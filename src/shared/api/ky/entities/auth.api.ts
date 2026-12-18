import { apiClientV1, authorizedApiClientV1 } from '@/shared/api/ky/instance'

export interface CreateOtpDto {
    phone: string
}

export interface CreateOtpResponse {
    success: boolean
    reason?: string
    retryDelay?: number
}

export interface User {
    _id: string
    phone: string
    firstname?: string
    middlename?: string
    lastname?: string
    email?: string
    city?: string
}

export interface SignInDto {
    phone: string
    code: number
}

export interface SignInResponse {
    success: boolean
    reason?: string
    user?: User
    token?: string
}

export interface SessionResponse {
    success: boolean
    reason?: string
    user?: User
}

export interface ProfileFields {
    firstname: string
    middlename: string
    lastname: string
    email: string
    city: string
}

export interface UpdateProfileDto {
    phone: string
    profile: ProfileFields
}

export interface UpdateProfileResponse {
    success: boolean
    reason?: string
    user?: User
}

export const createOtp = (dto: CreateOtpDto) => apiClientV1.post('auth/otp', { json: dto }).json<CreateOtpResponse>()

export const signIn = (dto: SignInDto) => apiClientV1.post('users/signin', { json: dto }).json<SignInResponse>()

export const getSession = () => authorizedApiClientV1.get('users/session', { retry: 0 }).json<SessionResponse>()

export const updateProfile = (dto: UpdateProfileDto) =>
    authorizedApiClientV1.patch('users/profile', { json: dto }).json<UpdateProfileResponse>()
