import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

import { AuthStore } from './AuthStore'

describe('AuthStore.requestOtp', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let store: AuthStore

    beforeEach(() => {
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new AuthStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('sends POST /api/v1/auth/otp with the phone in the API format and keeps the confirmed code', async () => {
        let sent: { path: string; method: string; body: unknown } | undefined

        // The body is read while the request is in flight: ky consumes it afterwards.
        fetchMock.mockImplementationOnce(async input => {
            const request = new Request(input)
            sent = { path: new URL(request.url).pathname, method: request.method, body: await request.clone().json() }

            return jsonResponse({ success: true, retryDelay: 120000 }, 201)
        })
        store.setPhone('+7 913 123 45 67')

        await expect(store.requestOtp()).resolves.toBe(true)

        expect(sent).toEqual({ path: '/api/v1/auth/otp', method: 'POST', body: { phone: '89131234567' } })
        expect(store.sentOtp).toEqual({ phone: '89131234567', retryDelay: 120000 })
        expect(store.otpRequestError).toBeNull()
        expect(store.isRequestingOtp).toBe(false)
    })

    it('sends nothing for an incomplete number', async () => {
        store.setPhone('+7 913 123')

        await expect(store.requestOtp()).resolves.toBe(false)

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('sends one request while one is in flight', async () => {
        store.setPhone('9131234567')
        let answer: (response: Response) => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise(resolve => (answer = resolve)))

        const first = store.requestOtp()
        await expect(store.requestOtp()).resolves.toBe(false)
        expect(store.isRequestingOtp).toBe(true)

        answer(jsonResponse({ success: true, retryDelay: 120000 }, 201))
        await first

        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(store.isRequestingOtp).toBe(false)
    })

    it.each([
        [
            'a 400 response',
            () => jsonResponse({ message: ['phone must be a string'], statusCode: 400 }, 400),
            'rejected',
        ],
        ['success: false', () => jsonResponse({ success: false, reason: 'Ошибка' }, 201), 'rejected'],
        ['a 500 response', () => jsonResponse({}, 500), 'server'],
        ['a success without retryDelay', () => jsonResponse({ success: true }, 201), 'server'],
    ])('reports %s as a %s error and keeps no sent code', async (_case, response, kind) => {
        store.setPhone('9131234567')
        fetchMock.mockResolvedValueOnce(response())

        await expect(store.requestOtp()).resolves.toBe(false)

        expect(store.otpRequestError?.kind).toBe(kind)
        expect(store.sentOtp).toBeNull()
        expect(store.isRequestingOtp).toBe(false)
    })

    it('reports a lost connection as a network error', async () => {
        store.setPhone('9131234567')
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

        await store.requestOtp()

        expect(store.otpRequestError).toEqual({ kind: 'network' })
    })

    it('ignores an answer for a number that was edited while the request was in flight', async () => {
        store.setPhone('9131234567')
        let answer: (response: Response) => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise(resolve => (answer = resolve)))

        const request = store.requestOtp()
        store.setPhone('9161234567')
        answer(jsonResponse({ success: true, retryDelay: 120000 }, 201))

        await expect(request).resolves.toBe(false)
        expect(store.sentOtp).toBeNull()
        expect(store.isRequestingOtp).toBe(false)
    })

    it('keeps the result when typing does not change the number', async () => {
        store.setPhone('9131234567')
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 120000 }, 201))
        await store.requestOtp()

        store.setPhone('+7 913 123 45 678')

        expect(store.sentOtp).toEqual({ phone: '89131234567', retryDelay: 120000 })
    })

    it('drops the previous result when the number changes', async () => {
        store.setPhone('9131234567')
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 120000 }, 201))
        await store.requestOtp()

        store.setPhone('+7 913 123 45 6')

        expect(store.sentOtp).toBeNull()
        expect(store.otpRequestError).toBeNull()
    })

    it('drops the error of the previous number when the number changes, and keeps it while it does not', async () => {
        store.setPhone('9131234567')
        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
        await store.requestOtp()
        expect(store.otpRequestError).toEqual({ kind: 'server' })

        store.setPhone('+7 913 123 45 67 8a')
        expect(store.otpRequestError).toEqual({ kind: 'server' })

        store.setPhone('+7 913 123 45 6')
        expect(store.otpRequestError).toBeNull()
    })

    it.each([
        ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
        ['a 400 response', () => Promise.resolve(jsonResponse({ message: ['phone must be a string'] }, 400))],
        ['success: false', () => Promise.resolve(jsonResponse({ success: false, reason: 'Ошибка' }, 201))],
    ])('does not show %s of a request for the previous number', async (_case, fail) => {
        store.setPhone('9131234567')
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise<void>(resolve => (finish = resolve)).then(fail))

        const request = store.requestOtp()
        store.setPhone('9161234567')
        finish()

        await expect(request).resolves.toBe(false)
        expect(store.phone).toBe('+7 916 123 45 67')
        expect(store.otpRequestError).toBeNull()
        expect(store.sentOtp).toBeNull()
        expect(store.isRequestingOtp).toBe(false)
    })

    it('does not store the phone or the code in localStorage', async () => {
        localStorage.clear()
        store.setPhone('9131234567')
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 120000 }, 201))

        await store.requestOtp()

        expect(localStorage.length).toBe(0)
    })
})
