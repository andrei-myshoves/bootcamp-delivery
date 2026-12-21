import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

import { AuthStore } from './AuthStore'

const user = {
    _id: '6745f0c2a1b3c4d5e6f70812',
    phone: '89131234567',
    firstname: 'Иван',
    lastname: 'Иванов',
}

const signedIn = { success: true, user, token: 'session-token' }

interface SentRequest {
    path: string
    method: string
    authorization: string | null
    body: unknown
}

describe('AuthStore sign-in and session', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const sent: SentRequest[] = []
    let store: AuthStore

    const answer = (respond: () => Response | Promise<Response>) => {
        fetchMock.mockImplementationOnce(async input => {
            const request = new Request(input)
            const text = await request.clone().text()

            sent.push({
                path: new URL(request.url).pathname,
                method: request.method,
                authorization: request.headers.get('Authorization'),
                body: text ? JSON.parse(text) : null,
            })

            return respond()
        })
    }

    const requestCode = async () => {
        store.setPhone('+7 913 123 45 67')
        answer(() => jsonResponse({ success: true, retryDelay: 120000 }, 201))
        await store.requestOtp()
        sent.length = 0
        fetchMock.mockClear()
    }

    beforeEach(() => {
        localStorage.clear()
        sent.length = 0
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new AuthStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    describe('confirmOtp', () => {
        it('signs in with the sent phone and the code as a number, keeps the user and saves only the token', async () => {
            await requestCode()
            store.setCode('345231')
            answer(() => jsonResponse(signedIn))

            await expect(store.confirmOtp()).resolves.toBe(true)

            expect(sent).toEqual([
                {
                    path: '/api/v1/users/signin',
                    method: 'POST',
                    authorization: null,
                    body: { phone: '89131234567', code: 345231 },
                },
            ])
            expect(store.user).toEqual(user)
            expect(store.isAuthenticated).toBe(true)
            expect(store.code).toBe('')
            expect(localStorage.getItem('sessionToken')).toBe('session-token')
            expect(localStorage.length).toBe(1)
        })

        it('signs in with a Polish number in the +48 format the API accepted', async () => {
            store.setPhone('+48 512 345 678')
            answer(() => jsonResponse({ success: true, retryDelay: 120000 }, 201))
            await expect(store.requestOtp()).resolves.toBe(true)
            store.setCode('345231')
            answer(() => jsonResponse({ ...signedIn, user: { ...user, phone: '+48512345678' } }))

            await expect(store.confirmOtp()).resolves.toBe(true)

            expect(sent.map(({ path, body }) => ({ path, body }))).toEqual([
                { path: '/api/v1/auth/otp', body: { phone: '+48512345678' } },
                { path: '/api/v1/users/signin', body: { phone: '+48512345678', code: 345231 } },
            ])
            expect(store.user?.phone).toBe('+48512345678')
        })

        it('sends a code with a leading zero as the number the contract requires, which drops the zero', async () => {
            await requestCode()
            store.setCode('012345')
            answer(() => jsonResponse(signedIn))

            await store.confirmOtp()

            expect(store.code).toBe('')
            expect(sent[0].body).toEqual({ phone: '89131234567', code: 12345 })
        })

        it('does not send a code too long to be sent as an exact number and asks to check it', async () => {
            await requestCode()
            store.setCode('12345678901234567890')

            await expect(store.confirmOtp()).resolves.toBe(false)

            expect(fetchMock).not.toHaveBeenCalled()
            expect(store.confirmOtpError).toEqual({ kind: 'rejected', reason: null })
        })

        it('keeps only digits of a typed or pasted code', () => {
            store.setCode(' 345-231 ')

            expect(store.code).toBe('345231')
        })

        it('sends nothing without a sent code or an entered code', async () => {
            store.setCode('345231')
            await expect(store.confirmOtp()).resolves.toBe(false)

            await requestCode()
            await expect(store.confirmOtp()).resolves.toBe(false)

            expect(fetchMock).not.toHaveBeenCalled()
        })

        it('sends one request while one is in flight', async () => {
            await requestCode()
            store.setCode('345231')
            let finish: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse(signedIn))
            )

            const first = store.confirmOtp()
            await expect(store.confirmOtp()).resolves.toBe(false)
            expect(store.isConfirmingOtp).toBe(true)

            finish()
            await expect(first).resolves.toBe(true)
            expect(fetchMock).toHaveBeenCalledTimes(1)
            expect(store.isConfirmingOtp).toBe(false)
        })

        it.each([
            [
                'a rejected code (4xx)',
                () => jsonResponse({ message: 'Неверный код', statusCode: 400 }, 400),
                'rejected',
            ],
            ['success: false', () => jsonResponse({ success: false, reason: 'Неверный код' }), 'rejected'],
            ['a server error', () => jsonResponse({}, 500), 'server'],
            ['a success without a token', () => jsonResponse({ success: true, user }), 'server'],
            [
                'a success with a broken user',
                () => jsonResponse({ success: true, token: 't', user: { _id: 1 } }),
                'server',
            ],
        ])('reports %s as %s and saves no session', async (_case, response, kind) => {
            await requestCode()
            store.setCode('111111')
            answer(response)

            await expect(store.confirmOtp()).resolves.toBe(false)

            expect(store.confirmOtpError?.kind).toBe(kind)
            expect(store.isAuthenticated).toBe(false)
            expect(store.user).toBeNull()
            expect(localStorage.getItem('sessionToken')).toBeNull()
        })

        it('reports a lost connection and lets the corrected code be sent again', async () => {
            await requestCode()
            store.setCode('111111')
            fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
            await store.confirmOtp()
            expect(store.confirmOtpError).toEqual({ kind: 'network' })

            store.setCode('345231')
            expect(store.confirmOtpError).toBeNull()
            answer(() => jsonResponse(signedIn))

            await expect(store.confirmOtp()).resolves.toBe(true)
        })

        it('does not show the error of a code that was changed while it was checked', async () => {
            await requestCode()
            store.setCode('111111')
            let finish: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse({}, 400))
            )

            const request = store.confirmOtp()
            store.setCode('345231')
            finish()
            await request

            expect(store.confirmOtpError).toBeNull()
        })

        it('keeps the sent code while a resend is in flight and replaces it when the new one is confirmed', async () => {
            await requestCode()
            const firstCode = store.sentOtp
            let finish: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finish = resolve)).then(() =>
                    jsonResponse({ success: true, retryDelay: 60000 }, 201)
                )
            )

            const resend = store.requestOtp()
            expect(store.sentOtp).toBe(firstCode)

            finish()
            await expect(resend).resolves.toBe(true)
            expect(store.sentOtp).toEqual({ phone: '89131234567', retryDelay: 60000, sentAt: expect.any(Number) })
        })
    })

    describe('restoreSession', () => {
        it('sends no request without a saved token', async () => {
            await store.restoreSession()

            expect(fetchMock).not.toHaveBeenCalled()
            expect(store.sessionStatus).toBe('anonymous')
        })

        it('ignores a blank saved token', async () => {
            localStorage.setItem('sessionToken', '   ')

            await store.restoreSession()

            expect(fetchMock).not.toHaveBeenCalled()
            expect(store.sessionStatus).toBe('anonymous')
        })

        it('confirms the saved token with GET /users/session and the Bearer header', async () => {
            localStorage.setItem('sessionToken', 'session-token')
            answer(() => jsonResponse({ success: true, user }))

            await store.restoreSession()

            expect(sent).toEqual([
                {
                    path: '/api/v1/users/session',
                    method: 'GET',
                    authorization: 'Bearer session-token',
                    body: null,
                },
            ])
            expect(store.sessionStatus).toBe('authenticated')
            expect(store.user).toEqual(user)
        })

        it('checks the session once for concurrent and repeated calls', async () => {
            localStorage.setItem('sessionToken', 'session-token')
            answer(() => jsonResponse({ success: true, user }))

            await Promise.all([store.restoreSession(), store.restoreSession()])
            await store.restoreSession()

            expect(fetchMock).toHaveBeenCalledTimes(1)
        })

        it.each([
            ['401', () => jsonResponse({ message: 'Unauthorized', statusCode: 401 }, 401)],
            ['403', () => jsonResponse({ message: 'Forbidden', statusCode: 403 }, 403)],
            ['success: false', () => jsonResponse({ success: false, reason: 'Не авторизован' })],
        ])('drops a session the server rejects (%s)', async (_case, response) => {
            localStorage.setItem('sessionToken', 'expired-token')
            answer(response)

            await store.restoreSession()

            expect(store.sessionStatus).toBe('anonymous')
            expect(store.user).toBeNull()
            expect(localStorage.getItem('sessionToken')).toBeNull()
        })

        it.each([
            ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
            ['a server error', () => Promise.resolve(jsonResponse({}, 500))],
            ['too many requests (429)', () => Promise.resolve(jsonResponse({ message: 'Too Many Requests' }, 429))],
            ['a success without a user', () => Promise.resolve(jsonResponse({ success: true }))],
        ])('keeps the token when %s leaves the session unconfirmed, and checks again later', async (_case, fail) => {
            localStorage.setItem('sessionToken', 'session-token')
            fetchMock.mockImplementationOnce(fail)

            await store.restoreSession()

            expect(store.sessionStatus).toBe('unconfirmed')
            expect(store.isAuthenticated).toBe(false)
            expect(localStorage.getItem('sessionToken')).toBe('session-token')

            answer(() => jsonResponse({ success: true, user }))
            await store.restoreSession()

            expect(store.sessionStatus).toBe('authenticated')
        })

        it('lets a sign-in win over a session check of the previous token that ends later', async () => {
            localStorage.setItem('sessionToken', 'old-token')
            let finishCheck: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finishCheck = resolve)).then(() =>
                    jsonResponse({ message: 'Unauthorized' }, 401)
                )
            )
            const check = store.restoreSession()
            await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

            await requestCode()
            store.setCode('345231')
            answer(() => jsonResponse(signedIn))
            await store.confirmOtp()

            finishCheck()
            await check

            expect(store.isAuthenticated).toBe(true)
            expect(store.user).toEqual(user)
            expect(localStorage.getItem('sessionToken')).toBe('session-token')
        })

        it('keeps only the string fields of the user and drops null ones', async () => {
            localStorage.setItem('sessionToken', 'session-token')
            answer(() => jsonResponse({ success: true, user: { ...user, email: null, city: 'Томск' } }))

            await store.restoreSession()

            expect(store.user).toEqual({ ...user, city: 'Томск' })
        })

        it('does not ask the server again right after a sign-in', async () => {
            await requestCode()
            store.setCode('345231')
            answer(() => jsonResponse(signedIn))
            await store.confirmOtp()
            fetchMock.mockReset()

            await store.restoreSession()

            expect(fetchMock).not.toHaveBeenCalled()
            expect(store.isAuthenticated).toBe(true)
        })
    })

    describe('blocked storage', () => {
        it('treats a token that cannot be read as no session', async () => {
            vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
                throw new DOMException('The operation is insecure.', 'SecurityError')
            })

            await store.restoreSession()

            expect(store.sessionStatus).toBe('anonymous')
            expect(fetchMock).not.toHaveBeenCalled()
            vi.restoreAllMocks()
        })

        it('still signs in when the token cannot be saved', async () => {
            await requestCode()
            vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
            })
            store.setCode('345231')
            answer(() => jsonResponse(signedIn))

            await expect(store.confirmOtp()).resolves.toBe(true)

            expect(store.isAuthenticated).toBe(true)
            vi.restoreAllMocks()
        })
    })

    describe('signOut', () => {
        const signInWithCode = async () => {
            await requestCode()
            store.setCode('345231')
            answer(() => jsonResponse(signedIn))
            await store.confirmOtp()
            store.resetProfileForm(user)
            sent.length = 0
            fetchMock.mockClear()
        }

        it('ends the session: drops the token, the user, the profile form and the sign-in input', async () => {
            await signInWithCode()

            store.signOut()

            expect(localStorage.getItem('sessionToken')).toBeNull()
            expect(store.user).toBeNull()
            expect(store.sessionStatus).toBe('anonymous')
            expect(store.isAuthenticated).toBe(false)
            expect(store.profileForm).toEqual({ firstname: '', middlename: '', lastname: '', email: '', city: '' })
            expect(store.phone).toBe('')
            expect(store.code).toBe('')
            expect(store.sentOtp).toBeNull()
            expect(sent).toEqual([])
        })

        it('does not restore the ended session, neither now nor after the app is reloaded', async () => {
            await signInWithCode()
            store.signOut()

            await store.restoreSession()
            const reloaded = new AuthStore()
            await reloaded.restoreSession()

            expect(store.sessionStatus).toBe('anonymous')
            expect(reloaded.sessionStatus).toBe('anonymous')
            expect(reloaded.user).toBeNull()
            expect(fetchMock).not.toHaveBeenCalled()
        })

        it('keeps the user signed out when a session check started before it answers later', async () => {
            localStorage.setItem('sessionToken', 'session-token')
            let finish: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse({ success: true, user }))
            )

            const check = store.restoreSession()
            store.signOut()
            finish()
            await check

            expect(store.sessionStatus).toBe('anonymous')
            expect(store.user).toBeNull()
            expect(localStorage.getItem('sessionToken')).toBeNull()
        })

        it('can be repeated without changing the signed-out state', async () => {
            await signInWithCode()

            store.signOut()
            store.signOut()

            expect(store.sessionStatus).toBe('anonymous')
            expect(store.user).toBeNull()
        })
    })

    describe('isSentOtpActive', () => {
        it('is true only for the same number until the delay is over', async () => {
            await requestCode()
            expect(store.isSentOtpActive()).toBe(true)

            store.setPhone('+7 916 123 45 67')
            expect(store.isSentOtpActive()).toBe(false)
        })
    })
})
