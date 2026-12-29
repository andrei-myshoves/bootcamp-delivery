import { createMemoryHistory, createRouter } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { routeTree } from '@/routeTree.gen'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'
import { RootStore } from '@/store/RootStore'

const stores = vi.hoisted(() => ({ current: null as RootStore | null }))

vi.mock('@/store/RootStore', async importOriginal => ({
    ...(await importOriginal<typeof import('@/store/RootStore')>()),
    get rootStore() {
        return stores.current
    },
}))

const user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567', firstname: 'Иван' }

const profileMatch = (router: { state: { matches: { routeId: string; status: string; context: unknown }[] } }) =>
    router.state.matches.find(match => match.routeId === '/profile')

let store: RootStore

const openProfile = async () => {
    const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: ['/profile'] }),
    })
    const visited: string[] = []
    router.subscribe('onBeforeNavigate', event => visited.push(event.toLocation.pathname))

    return { router, visited, authStore: store.authStore, load: router.load() }
}

describe('/profile route guard', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const authorization: (string | null)[] = []

    const answerSession = (response: () => Response | Promise<Response>) => {
        fetchMock.mockImplementationOnce(async input => {
            authorization.push(new Request(input).headers.get('Authorization'))

            return response()
        })
    }

    beforeEach(() => {
        localStorage.clear()
        store = new RootStore()
        stores.current = store
        authorization.length = 0
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('lets a user with a confirmed session in, after one Bearer session check', async () => {
        localStorage.setItem('sessionToken', 'session-token')
        answerSession(() => jsonResponse({ success: true, user }))

        const { router, visited, authStore, load } = await openProfile()
        await load

        expect(visited).not.toContain('/sign-in')
        expect(router.state.location.pathname).toBe('/profile')
        expect(authStore.isAuthenticated).toBe(true)
        expect(authorization).toEqual(['Bearer session-token'])
    })

    it('sends a user without a session to /sign-in without asking the server', async () => {
        const { router, load } = await openProfile()
        await load

        expect(router.state.location.pathname).toBe('/sign-in')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('waits for the session to be restored instead of redirecting early', async () => {
        localStorage.setItem('sessionToken', 'session-token')
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() => jsonResponse({ success: true, user }))
        )

        const { router, visited, authStore, load } = await openProfile()
        await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())

        expect(authStore.sessionStatus).toBe('checking')
        expect(router.state.location.pathname).toBe('/profile')
        expect(visited).not.toContain('/sign-in')

        finish()
        await load

        expect(visited).not.toContain('/sign-in')
        expect(router.state.location.pathname).toBe('/profile')
    })

    it.each([
        ['401', () => jsonResponse({ message: 'Unauthorized' }, 401)],
        ['403', () => jsonResponse({ message: 'Forbidden' }, 403)],
        ['success: false', () => jsonResponse({ success: false, reason: 'Не авторизован' })],
    ])(
        'sends a user whose session the server rejects (%s) to /sign-in and drops the token',
        async (_case, response) => {
            localStorage.setItem('sessionToken', 'session-token')
            answerSession(response)

            const { router, authStore, load } = await openProfile()
            await load

            expect(router.state.location.pathname).toBe('/sign-in')
            expect(authStore.isAuthenticated).toBe(false)
            expect(localStorage.getItem('sessionToken')).toBeNull()
        }
    )

    it.each([
        ['a server error (500)', () => Promise.resolve(jsonResponse({}, 500))],
        ['a lost connection', () => Promise.reject(new TypeError('Failed to fetch'))],
        ['a success without a user', () => Promise.resolve(jsonResponse({ success: true }))],
    ])('shows the route error instead of the sign-in when %s leaves the session unconfirmed', async (_case, fail) => {
        localStorage.setItem('sessionToken', 'session-token')
        fetchMock.mockImplementationOnce(fail)

        const { router, visited, authStore, load } = await openProfile()
        await load

        expect(visited).not.toContain('/sign-in')
        expect(router.state.location.pathname).toBe('/profile')
        expect(profileMatch(router)?.status).toBe('error')
        expect(authStore.sessionStatus).toBe('unconfirmed')
        expect(localStorage.getItem('sessionToken')).toBe('session-token')
        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('checks the session once more on router.invalidate() and opens the profile once the server answers', async () => {
        localStorage.setItem('sessionToken', 'session-token')
        answerSession(() => jsonResponse({}, 500))

        const { router, load } = await openProfile()
        await load
        expect(profileMatch(router)?.status).toBe('error')

        answerSession(() => jsonResponse({ success: true, user }))
        await router.invalidate()

        expect(profileMatch(router)?.status).toBe('success')
        expect(profileMatch(router)?.context).toMatchObject({ user })
        expect(router.state.location.pathname).toBe('/profile')
        expect(authorization).toEqual(['Bearer session-token', 'Bearer session-token'])
    })

    it('does not ask the server again when the confirmed profile is opened again', async () => {
        localStorage.setItem('sessionToken', 'session-token')
        answerSession(() => jsonResponse({ success: true, user }))

        const { router, load } = await openProfile()
        await load
        await router.navigate({ to: '/' })
        await router.navigate({ to: '/profile' })

        expect(router.state.location.pathname).toBe('/profile')
        expect(fetchMock).toHaveBeenCalledOnce()
    })

    it('fills the profile form from the user on every visit, so unsaved edits are dropped after leaving', async () => {
        localStorage.setItem('sessionToken', 'session-token')
        answerSession(() => jsonResponse({ success: true, user }))

        const { router, authStore, load } = await openProfile()
        await load
        expect(authStore.profileForm.firstname).toBe('Иван')

        authStore.setProfileField('firstname', 'Пётр')
        await router.navigate({ to: '/' })
        await router.navigate({ to: '/profile' })

        expect(authStore.profileForm.firstname).toBe('Иван')
        expect(authStore.user?.firstname).toBe('Иван')
        expect(fetchMock).toHaveBeenCalledOnce()
    })
})
