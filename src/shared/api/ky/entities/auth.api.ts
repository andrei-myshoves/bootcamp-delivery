import { apiClientV1 } from '@/shared/api/ky/instance'

export interface CreateOtpDto {
    phone: string
}

export interface CreateOtpResponse {
    success: boolean
    reason?: string
    retryDelay?: number
}

export const createOtp = (dto: CreateOtpDto) => apiClientV1.post('auth/otp', { json: dto }).json<CreateOtpResponse>()
