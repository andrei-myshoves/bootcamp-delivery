import { apiClientV1 } from '@/shared/api/ky/instance'

/** Body of `POST /api/v1/auth/otp`. The API accepts any string here, so the client must send a checked number. */
export interface CreateOtpDto {
    /** «89990009999»: 8 and 10 digits, the format of the API examples and of `User.phone`. */
    phone: string
}

export interface CreateOtpResponse {
    success: boolean
    reason?: string
    /** Milliseconds until another code may be requested; a repeated request returns the time that is left. */
    retryDelay?: number
}

/** Sends a one-time sign-in code to the phone. ky never retries POST requests, so one call sends one code. */
export const createOtp = (dto: CreateOtpDto) => apiClientV1.post('auth/otp', { json: dto }).json<CreateOtpResponse>()
