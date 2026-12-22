import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { User } from '@/shared/api/ky/entities/auth.api'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

import { AuthStore } from './AuthStore'

const user: User = {
    _id: '6745f0c2a1b3c4d5e6f70812',
    phone: '89131234567',
    lastname: 'Иванов',
    firstname: 'Иван',
    middlename: 'Иванович',
    email: 'ivan@example.com',
    city: 'Москва',
}

interface SentRequest {
    method: string
    path: string
    authorization: string | null
    body: unknown
}

describe('AuthStore profile update', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const sent: SentRequest[] = []
    let store: AuthStore

    const answer = (respond: () => Response | Promise<Response>) => {
        fetchMock.mockImplementationOnce(async input => {
            const request = new Request(input)
            const text = await request.clone().text()

            sent.push({
                method: request.method,
                path: new URL(request.url).pathname,
                authorization: request.headers.get('Authorization'),
                body: text ? JSON.parse(text) : null,
            })

            return respond()
        })
    }

    const signIn = () => {
        store.user = user
        store.sessionStatus = 'authenticated'
        store.resetProfileForm(user)
    }

    beforeEach(() => {
        localStorage.clear()
        localStorage.setItem('sessionToken', 'session-token')
        sent.length = 0
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new AuthStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('fills the form from the user, with empty strings for missing optional data', () => {
        store.resetProfileForm({ _id: user._id, phone: user.phone, city: 'Томск' })

        expect(store.profileForm).toEqual({ firstname: '', middlename: '', lastname: '', email: '', city: 'Томск' })
    })

    it('sends PATCH /users/profile with the Bearer token, the current phone and the trimmed form', async () => {
        signIn()
        store.setProfileField('lastname', '  Петров ')
        store.setProfileField('city', ' Томск')
        answer(() => jsonResponse({ success: true, user: { ...user, lastname: 'Петров', city: 'Томск' } }))

        await expect(store.updateProfile()).resolves.toBe(true)

        expect(sent).toEqual([
            {
                method: 'PATCH',
                path: '/api/v1/users/profile',
                authorization: 'Bearer session-token',
                body: {
                    phone: '89131234567',
                    profile: {
                        firstname: 'Иван',
                        middlename: 'Иванович',
                        lastname: 'Петров',
                        email: 'ivan@example.com',
                        city: 'Томск',
                    },
                },
            },
        ])
    })

    it('replaces the user and the form with the saved data only after a confirmed success', async () => {
        signIn()
        const savedUser = { ...user, email: 'petrov@example.com' }
        store.setProfileField('email', 'petrov@example.com')
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() =>
                jsonResponse({ success: true, user: savedUser })
            )
        )

        const update = store.updateProfile()

        expect(store.isUpdatingProfile).toBe(true)
        expect(store.user).toEqual(user)

        finish()
        await update

        expect(store.user).toEqual(savedUser)
        expect(store.profileForm.email).toBe('petrov@example.com')
        expect(store.isProfileUpdated).toBe(true)
        expect(store.isUpdatingProfile).toBe(false)
        expect(store.profileUpdateError).toBeNull()
    })

    it('sends one request while one is in flight', async () => {
        signIn()
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse({ success: true, user }))
        )

        const first = store.updateProfile()
        await expect(store.updateProfile()).resolves.toBe(false)

        finish()
        await expect(first).resolves.toBe(true)
        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('sends nothing without a signed-in user', async () => {
        await expect(store.updateProfile()).resolves.toBe(false)

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([
        ['success: false', () => jsonResponse({ success: false, reason: 'Некорректный email' }), 'rejected'],
        ['a success without a user', () => jsonResponse({ success: true }), 'server'],
        ['a success with a broken user', () => jsonResponse({ success: true, user: { _id: 1 } }), 'server'],
        ['a rejected request (400)', () => jsonResponse({ message: 'Bad Request' }, 400), 'rejected'],
        ['a server error (500)', () => jsonResponse({}, 500), 'server'],
        ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch')), 'network'],
    ])('reports %s as %s and keeps the user and the typed values', async (_case, response, kind) => {
        signIn()
        store.setProfileField('city', 'Томск')
        answer(response)

        await expect(store.updateProfile()).resolves.toBe(false)

        expect(store.profileUpdateError?.kind).toBe(kind)
        expect(store.user).toEqual(user)
        expect(store.profileForm.city).toBe('Томск')
        expect(store.isProfileUpdated).toBe(false)
        expect(store.isUpdatingProfile).toBe(false)
        expect(store.isAuthenticated).toBe(true)
        expect(localStorage.getItem('sessionToken')).toBe('session-token')
    })

    it.each([401, 403])('ends the session when the server rejects the token (%s)', async status => {
        signIn()
        answer(() => jsonResponse({ message: 'Unauthorized' }, status))

        await expect(store.updateProfile()).resolves.toBe(false)

        expect(store.isAuthenticated).toBe(false)
        expect(store.user).toBeNull()
        expect(localStorage.getItem('sessionToken')).toBeNull()
    })

    it('clears the previous result when a field is edited', async () => {
        signIn()
        answer(() => jsonResponse({}, 500))
        await store.updateProfile()
        expect(store.profileUpdateError).not.toBeNull()

        store.setProfileField('city', 'Томск')

        expect(store.profileUpdateError).toBeNull()
        expect(store.isProfileUpdated).toBe(false)
    })

    it('ignores an answer that arrives after the session changed during the save', async () => {
        signIn()
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() =>
                jsonResponse({ success: true, user: { ...user, city: 'Томск' } })
            )
        )

        const update = store.updateProfile()
        localStorage.setItem('sessionToken', 'another-token')
        finish()

        await expect(update).resolves.toBe(false)
        expect(store.user).toEqual(user)
        expect(store.isProfileUpdated).toBe(false)
        expect(store.isUpdatingProfile).toBe(false)
    })

    it('does not bring the user back when a save finishes after signing out', async () => {
        signIn()
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() =>
                jsonResponse({ success: true, user: { ...user, city: 'Томск' } })
            )
        )

        const update = store.updateProfile()
        store.signOut()

        expect(store.isUpdatingProfile).toBe(false)

        finish()

        await expect(update).resolves.toBe(false)
        expect(store.user).toBeNull()
        expect(store.isAuthenticated).toBe(false)
        expect(store.isProfileUpdated).toBe(false)
        expect(store.isUpdatingProfile).toBe(false)
        expect(store.profileUpdateError).toBeNull()
    })

    describe('a save started before signing out and in again with the same token', () => {
        const startSaving = async (body: unknown, status = 200) => {
            const calls = fetchMock.mock.calls.length
            let finish: () => void = () => {}
            fetchMock.mockReturnValueOnce(
                new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse(body, status))
            )
            const saving = store.updateProfile()
            await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(calls + 1))

            return { saving, finish: () => finish() }
        }

        const signInAgain = () => {
            store.signOut()
            localStorage.setItem('sessionToken', 'session-token')
            signIn()
        }

        it.each([
            ['a success', { success: true, user: { ...user, city: 'Томск' } }, 200],
            ['a rejection', { success: false, reason: 'Нет доступа' }, 200],
            ['a server error', {}, 500],
            ['a rejected session', { message: 'Unauthorized' }, 401],
        ])('does not touch the new session or its save when it ends with %s', async (_case, body, status) => {
            signIn()
            const previous = await startSaving(body, status)
            signInAgain()
            const formOfNewSession = store.profileForm
            const current = await startSaving({ success: true, user: { ...user, city: 'Омск' } })

            previous.finish()

            await expect(previous.saving).resolves.toBe(false)
            expect(store.isUpdatingProfile).toBe(true)
            expect(store.isAuthenticated).toBe(true)
            expect(store.user).toEqual(user)
            expect(store.profileForm).toBe(formOfNewSession)
            expect(store.profileUpdateError).toBeNull()
            expect(store.isProfileUpdated).toBe(false)
            expect(localStorage.getItem('sessionToken')).toBe('session-token')

            current.finish()

            await expect(current.saving).resolves.toBe(true)
            expect(store.isUpdatingProfile).toBe(false)
            expect(store.user?.city).toBe('Омск')
            expect(store.isProfileUpdated).toBe(true)
        })
    })

    it('counts every refill of the form, so the page can start it afresh', () => {
        const first = store.resetProfileForm(user)
        const second = store.resetProfileForm(user)

        expect(second).toBe(first + 1)
    })

    describe('email in the PATCH payload', () => {
        const expectedProfile = (email: string) => ({
            firstname: 'Пётр',
            middlename: 'Иванович',
            lastname: 'Петров',
            email,
            city: 'Томск',
        })

        const fillForm = (email: string) => {
            store.setProfileField('firstname', ' Пётр')
            store.setProfileField('lastname', 'Петров ')
            store.setProfileField('city', 'Томск')
            store.setProfileField('email', email)
        }

        it.each([
            ['a filled email', ' petrov@example.com ', 'petrov@example.com'],
            ['an empty email', '', ''],
            ['an email of spaces, empty after trim', '   ', ''],
        ])('sends the other fields as typed with %s', async (_case, typed, sentEmail) => {
            signIn()
            fillForm(typed)
            const savedUser = { ...user, ...expectedProfile(sentEmail) }
            answer(() => jsonResponse({ success: true, user: savedUser }))

            await expect(store.updateProfile()).resolves.toBe(true)

            expect(sent).toHaveLength(1)
            expect(sent[0].body).toStrictEqual({ phone: '89131234567', profile: expectedProfile(sentEmail) })
            expect(store.user).toEqual(savedUser)
        })

        it('clears a saved email: the server confirms the empty string and the user keeps it', async () => {
            signIn()
            fillForm('')
            const savedUser = { ...user, ...expectedProfile('') }
            answer(() => jsonResponse({ success: true, user: savedUser }))

            await expect(store.updateProfile()).resolves.toBe(true)

            expect(sent[0].body).toStrictEqual({ phone: '89131234567', profile: expectedProfile('') })
            expect(store.user?.email).toBe('')
            expect(store.profileForm.email).toBe('')
        })

        it('keeps every typed value, including an empty email, and the user when the update fails', async () => {
            signIn()
            fillForm('')
            answer(() => jsonResponse({}, 500))

            await expect(store.updateProfile()).resolves.toBe(false)

            expect(store.profileUpdateError).toEqual({ kind: 'server' })
            expect(store.profileForm).toEqual({
                firstname: ' Пётр',
                middlename: 'Иванович',
                lastname: 'Петров ',
                email: '',
                city: 'Томск',
            })
            expect(store.user).toEqual(user)
        })
    })
})
