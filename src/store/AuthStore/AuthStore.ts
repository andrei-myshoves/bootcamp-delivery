import { makeAutoObservable, runInAction } from 'mobx'

import { createOtp } from '@/shared/api/ky/entities/auth.api'
import { formatPhoneInput, toApiPhone } from '@/shared/lib/phone-mask'
import { type RequestError, toRequestError } from '@/store/DeliveryCalculatorStore/requestError'

export interface SentOtp {
    phone: string
    retryDelay: number
}

export class AuthStore {
    phone = ''
    isRequestingOtp = false
    otpRequestError: RequestError | null = null
    sentOtp: SentOtp | null = null

    constructor() {
        makeAutoObservable(this)
    }

    setPhone = (value: string) => {
        const phone = formatPhoneInput(value)

        if (phone === this.phone) {
            return
        }

        this.phone = phone
        this.otpRequestError = null
        this.sentOtp = null
    }

    requestOtp = async (): Promise<boolean> => {
        const phone = toApiPhone(this.phone)

        if (!phone || this.isRequestingOtp) {
            return false
        }

        this.isRequestingOtp = true
        this.otpRequestError = null
        this.sentOtp = null

        try {
            const response = await createOtp({ phone })
            const { retryDelay } = response

            runInAction(() => {
                if (toApiPhone(this.phone) !== phone) {
                    return
                }

                if (!response.success) {
                    this.otpRequestError = { kind: 'rejected', reason: response.reason ?? null }
                } else if (typeof retryDelay !== 'number') {
                    this.otpRequestError = { kind: 'server' }
                } else {
                    this.sentOtp = { phone, retryDelay }
                }
            })

            return this.sentOtp !== null
        } catch (error) {
            runInAction(() => {
                if (toApiPhone(this.phone) === phone) {
                    this.otpRequestError = toRequestError(error)
                }
            })

            return false
        } finally {
            runInAction(() => {
                this.isRequestingOtp = false
            })
        }
    }
}
