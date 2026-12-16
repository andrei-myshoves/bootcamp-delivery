import { createMemoryHistory, createRouter } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567', firstname: 'Иван' }

const openProfile = async () => {
    const { routeTree } = await import('@/routeTree.gen')
    const { rootStore } = await import('@/store/RootStore')
    const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: ['/profile'] }),
    })
    const visited: string[] = []
    router.subscribe('onBeforeNavigate', event => visited.push(event.toLocation.pathname))

    return { router, visited, authStore: rootStore.authStore, load: router.load() }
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
        vi.resetModules()
        localStorage.clear()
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
        ['401', () => jsonResponse({ message: 'Unauthorized' }, 401), null],
        ['success: false', () => jsonResponse({ success: false, reason: 'Не авторизован' }), null],
        ['a server error', () => jsonResponse({}, 500), 'session-token'],
    ])('sends a user whose session is rejected or unconfirmed (%s) to /sign-in', async (_case, response, token) => {
        localStorage.setItem('sessionToken', 'session-token')
        answerSession(response)

        const { router, authStore, load } = await openProfile()
        await load

        expect(router.state.location.pathname).toBe('/sign-in')
        expect(authStore.isAuthenticated).toBe(false)
        expect(localStorage.getItem('sessionToken')).toBe(token)
    })
})
