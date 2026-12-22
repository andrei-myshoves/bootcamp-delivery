import { isHTTPError } from 'ky'
import { makeAutoObservable, runInAction } from 'mobx'

import {
    createOtp,
    getSession,
    type ProfileFields,
    signIn,
    updateProfile,
    type User,
} from '@/shared/api/ky/entities/auth.api'
import { clearSessionToken, readSessionToken, saveSessionToken } from '@/shared/api/ky/session-token'
import { formatPhoneInput, toApiPhone } from '@/shared/lib/phone-mask'
import { type RequestError, toRequestError } from '@/store/DeliveryCalculatorStore/requestError'

interface SentOtp {
    phone: string
    retryDelay: number
    sentAt: number
}

type SessionStatus = 'unknown' | 'checking' | 'authenticated' | 'anonymous' | 'unconfirmed'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const OPTIONAL_USER_FIELDS = ['firstname', 'middlename', 'lastname', 'email', 'city'] as const

const SESSION_REJECTED_STATUSES = new Set([401, 403])

const toUser = (value: unknown): User | null => {
    if (!isRecord(value) || typeof value._id !== 'string' || !value._id || typeof value.phone !== 'string') {
        return null
    }

    const user: User = { _id: value._id, phone: value.phone }

    for (const field of OPTIONAL_USER_FIELDS) {
        const fieldValue = value[field]

        if (typeof fieldValue === 'string') {
            user[field] = fieldValue
        }
    }

    return user
}

const toOtpCodeInput = (value: string): string => value.replace(/\D/g, '')

const toProfileFields = (user: User): ProfileFields => ({
    firstname: user.firstname ?? '',
    middlename: user.middlename ?? '',
    lastname: user.lastname ?? '',
    email: user.email ?? '',
    city: user.city ?? '',
})

const EMPTY_PROFILE_FORM: ProfileFields = { firstname: '', middlename: '', lastname: '', email: '', city: '' }

const trimProfileFields = (fields: ProfileFields): ProfileFields => ({
    firstname: fields.firstname.trim(),
    middlename: fields.middlename.trim(),
    lastname: fields.lastname.trim(),
    email: fields.email.trim(),
    city: fields.city.trim(),
})

export class AuthStore {
    phone = ''
    isRequestingOtp = false
    otpRequestError: RequestError | null = null
    sentOtp: SentOtp | null = null

    code = ''
    isConfirmingOtp = false
    confirmOtpError: RequestError | null = null

    user: User | null = null
    sessionStatus: SessionStatus = 'unknown'

    profileForm: ProfileFields = EMPTY_PROFILE_FORM
    isUpdatingProfile = false
    profileUpdateError: RequestError | null = null
    isProfileUpdated = false
    profileFormVersion = 0
    private sessionCheck: Promise<void> | null = null
    private sessionGeneration = 0

    constructor() {
        makeAutoObservable(this)
    }

    get isAuthenticated(): boolean {
        return this.sessionStatus === 'authenticated'
    }

    isSentOtpActive(): boolean {
        const { sentOtp } = this

        return (
            sentOtp !== null &&
            sentOtp.phone === toApiPhone(this.phone) &&
            sentOtp.sentAt + sentOtp.retryDelay > Date.now()
        )
    }

    setPhone = (value: string) => {
        const phone = formatPhoneInput(value)

        if (phone === this.phone) {
            return
        }

        this.phone = phone
        this.otpRequestError = null
        this.sentOtp = null
        this.code = ''
        this.confirmOtpError = null
    }

    setCode = (value: string) => {
        const code = toOtpCodeInput(value)

        if (code === this.code) {
            return
        }

        this.code = code
        this.confirmOtpError = null
    }

    requestOtp = async (): Promise<boolean> => {
        const phone = toApiPhone(this.phone)

        if (!phone || this.isRequestingOtp) {
            return false
        }

        const generation = this.sessionGeneration
        const isCurrentSession = () => this.sessionGeneration === generation

        this.isRequestingOtp = true
        this.otpRequestError = null

        try {
            const response = await createOtp({ phone })
            const { retryDelay } = response

            return runInAction(() => {
                if (!isCurrentSession() || toApiPhone(this.phone) !== phone) {
                    return false
                }

                if (!response.success) {
                    this.otpRequestError = { kind: 'rejected', reason: response.reason ?? null }

                    return false
                }

                if (typeof retryDelay !== 'number') {
                    this.otpRequestError = { kind: 'server' }

                    return false
                }

                this.sentOtp = { phone, retryDelay, sentAt: Date.now() }
                this.confirmOtpError = null

                return true
            })
        } catch (error) {
            runInAction(() => {
                if (isCurrentSession() && toApiPhone(this.phone) === phone) {
                    this.otpRequestError = toRequestError(error)
                }
            })

            return false
        } finally {
            runInAction(() => {
                if (isCurrentSession()) {
                    this.isRequestingOtp = false
                }
            })
        }
    }

    confirmOtp = async (): Promise<boolean> => {
        const { sentOtp, code } = this

        if (!sentOtp || !code || this.isConfirmingOtp) {
            return false
        }

        const numericCode = Number(code)

        if (!Number.isSafeInteger(numericCode)) {
            this.confirmOtpError = { kind: 'rejected', reason: null }

            return false
        }

        const generation = this.sessionGeneration
        const isCurrentSession = () => this.sessionGeneration === generation

        this.isConfirmingOtp = true
        this.confirmOtpError = null

        try {
            const response = await signIn({ phone: sentOtp.phone, code: numericCode })
            const { token } = response
            const user = toUser(response.user)

            return runInAction(() => {
                if (!isCurrentSession()) {
                    return false
                }

                if (response.success && typeof token === 'string' && token.trim() && user) {
                    this.startSession(token, user)

                    return true
                }

                if (this.code === code) {
                    this.confirmOtpError = response.success
                        ? { kind: 'server' }
                        : { kind: 'rejected', reason: response.reason ?? null }
                }

                return false
            })
        } catch (error) {
            runInAction(() => {
                if (isCurrentSession() && this.code === code) {
                    this.confirmOtpError = toRequestError(error)
                }
            })

            return false
        } finally {
            runInAction(() => {
                if (isCurrentSession()) {
                    this.isConfirmingOtp = false
                }
            })
        }
    }

    resetProfileForm = (user: User): number => {
        this.profileForm = toProfileFields(user)
        this.profileUpdateError = null
        this.isProfileUpdated = false
        this.profileFormVersion += 1

        return this.profileFormVersion
    }

    setProfileField = (field: keyof ProfileFields, value: string) => {
        this.profileForm = { ...this.profileForm, [field]: value }
        this.profileUpdateError = null
        this.isProfileUpdated = false
    }

    updateProfile = async (): Promise<boolean> => {
        const { user } = this

        if (!user || this.isUpdatingProfile) {
            return false
        }

        const profile = trimProfileFields(this.profileForm)
        const token = readSessionToken()
        const generation = this.sessionGeneration
        const isSameSession = () =>
            this.sessionGeneration === generation && readSessionToken() === token && this.user?._id === user._id

        this.isUpdatingProfile = true
        this.profileUpdateError = null
        this.isProfileUpdated = false

        try {
            const response = await updateProfile({ phone: user.phone, profile })
            const updatedUser = toUser(response.user)

            return runInAction(() => {
                if (!isSameSession()) {
                    return false
                }

                if (response.success && updatedUser) {
                    this.user = updatedUser
                    this.profileForm = toProfileFields(updatedUser)
                    this.isProfileUpdated = true

                    return true
                }

                this.profileUpdateError = response.success
                    ? { kind: 'server' }
                    : { kind: 'rejected', reason: response.reason ?? null }

                return false
            })
        } catch (error) {
            runInAction(() => {
                if (!isSameSession()) {
                    return
                }

                if (isHTTPError(error) && SESSION_REJECTED_STATUSES.has(error.response.status)) {
                    this.endSession()
                } else {
                    this.profileUpdateError = toRequestError(error)
                }
            })

            return false
        } finally {
            runInAction(() => {
                if (this.sessionGeneration === generation) {
                    this.isUpdatingProfile = false
                }
            })
        }
    }

    signOut = () => {
        this.sessionGeneration += 1
        this.endSession()
        this.sessionCheck = Promise.resolve()
        this.isRequestingOtp = false
        this.isConfirmingOtp = false
        this.isUpdatingProfile = false
        this.phone = ''
        this.otpRequestError = null
        this.sentOtp = null
        this.code = ''
        this.confirmOtpError = null
        this.profileForm = EMPTY_PROFILE_FORM
        this.profileUpdateError = null
        this.isProfileUpdated = false
    }

    restoreSession = (): Promise<void> => {
        if (this.sessionStatus === 'unconfirmed') {
            this.sessionCheck = null
        }

        this.sessionCheck ??= this.checkSession()

        return this.sessionCheck
    }

    private checkSession = async () => {
        const token = readSessionToken()

        if (!token) {
            runInAction(() => {
                this.sessionStatus = 'anonymous'
            })

            return
        }

        const generation = this.sessionGeneration
        const isCheckedSession = () => this.sessionGeneration === generation && readSessionToken() === token

        runInAction(() => {
            this.sessionStatus = 'checking'
        })

        try {
            const response = await getSession()
            const user = toUser(response.user)

            runInAction(() => {
                if (!isCheckedSession()) {
                    return
                }

                if (!response.success) {
                    this.endSession()
                } else if (user) {
                    this.user = user
                    this.sessionStatus = 'authenticated'
                } else {
                    this.sessionStatus = 'unconfirmed'
                }
            })
        } catch (error) {
            runInAction(() => {
                if (!isCheckedSession()) {
                    return
                }

                if (isHTTPError(error) && SESSION_REJECTED_STATUSES.has(error.response.status)) {
                    this.endSession()
                } else {
                    this.sessionStatus = 'unconfirmed'
                }
            })
        }
    }

    private startSession(token: string, user: User) {
        saveSessionToken(token)
        this.user = user
        this.sessionStatus = 'authenticated'
        this.sessionCheck = Promise.resolve()
        this.code = ''
    }

    private endSession() {
        clearSessionToken()
        this.user = null
        this.sessionStatus = 'anonymous'
    }
}
