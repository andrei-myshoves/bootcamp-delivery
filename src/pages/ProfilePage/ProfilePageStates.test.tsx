import '@/app/i18n'

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    Outlet,
    RouterProvider,
} from '@tanstack/react-router'
import { describe, expect, it, vi } from 'vitest'

import { ProfilePageError, ProfilePagePending } from './ProfilePageStates'

const LOADED = 'Profile loaded'

describe('Profile route states', () => {
    it('shows the loading state under the profile title', () => {
        render(<ProfilePagePending />)

        expect(screen.getByRole('heading', { level: 1, name: 'Профиль' })).toBeInTheDocument()
        expect(screen.getByRole('status')).toHaveTextContent('Загружаем профиль…')
    })

    it('explains the failure without technical details and loads the route again on «Повторить»', async () => {
        const user = userEvent.setup()
        let isServerDown = true
        const beforeLoad = vi.fn(() => {
            if (isServerDown) {
                throw new Error('TypeError: Failed to fetch at checkSession (AuthStore.ts:222)')
            }
        })
        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad,
                    errorComponent: ProfilePageError,
                    component: () => LOADED,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })
        await act(() => router.load())
        render(<RouterProvider router={router} />)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Не удалось загрузить профиль. Проверьте подключение и попробуйте ещё раз'
        )
        expect(screen.queryByText(/Failed to fetch|AuthStore/)).not.toBeInTheDocument()

        const callsBeforeRetry = beforeLoad.mock.calls.length
        isServerDown = false
        await user.click(screen.getByRole('button', { name: 'Повторить' }))

        expect(await screen.findByText(LOADED)).toBeInTheDocument()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(beforeLoad).toHaveBeenCalledTimes(callsBeforeRetry + 1)
    })
})
