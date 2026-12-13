import { makeAutoObservable, runInAction } from 'mobx'

import { createOtp } from '@/shared/api/ky/entities/auth.api'
import { formatPhoneInput, toApiPhone } from '@/shared/lib/phone-mask'
import { type RequestError, toRequestError } from '@/store/DeliveryCalculatorStore/requestError'

/** A code the API confirmed sending; the code screen (BOO-4) signs in with this phone. */
export interface SentOtp {
    /** In the API format, exactly as it was sent. */
    phone: string
    retryDelay: number
}

/** Sign-in by a one-time code. Nothing here is persisted: a code request is not a session. */
export class AuthStore {
    phone = ''
    isRequestingOtp = false
    otpRequestError: RequestError | null = null
    sentOtp: SentOtp | null = null

    constructor() {
        makeAutoObservable(this)
    }

    /** A changed number makes the previous result about another phone, so it is dropped. */
    setPhone = (value: string) => {
        const phone = formatPhoneInput(value)

        // An extra digit or a letter leaves the number as it was, and its result still applies.
        if (phone === this.phone) {
            return
        }

        this.phone = phone
        this.otpRequestError = null
        this.sentOtp = null
    }

    /**
     * Requests a sign-in code for the entered phone. Returns true only when the API confirmed sending it. Without a
     * complete number, or while a request is in flight, nothing is sent, so a double click cannot send two codes.
     */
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
                // The number was edited while the request was in flight: the answer is about another phone.
                if (toApiPhone(this.phone) !== phone) {
                    return
                }

                if (!response.success) {
                    this.otpRequestError = { kind: 'rejected', reason: response.reason ?? null }
                } else if (typeof retryDelay !== 'number') {
                    // The next step needs the delay; a success without it is not a usable answer.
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
