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
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { AppLink } from './AppLink'

const PROFILE_CONTENT = 'Profile page'

const renderInRouter = async (content: ReactNode) => {
    const rootRoute = createRootRoute({ component: Outlet })
    const router = createRouter({
        routeTree: rootRoute.addChildren([
            createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => content }),
            createRoute({ getParentRoute: () => rootRoute, path: '/profile', component: () => PROFILE_CONTENT }),
        ]),
        history: createMemoryHistory({ initialEntries: ['/'] }),
    })

    await act(() => router.load())
    render(<RouterProvider router={router} />)

    return router
}

describe('AppLink', () => {
    it('renders a link to the route with the button styles of the chosen variant and size', async () => {
        const label = 'Профиль'

        await renderInRouter(
            <AppLink to="/profile" variant="wrapper" size="icon" className="ml-4" aria-label={label}>
                <svg aria-hidden />
            </AppLink>
        )

        const link = await screen.findByRole('link', { name: label })

        expect(link).toHaveAttribute('href', '/profile')
        expect(link).toHaveClass('rounded-full', 'bg-secondary', 'size-8', 'ml-4')
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('uses the primary regular button styles by default', async () => {
        const label = 'Профиль'

        await renderInRouter(<AppLink to="/profile">{label}</AppLink>)

        expect(await screen.findByRole('link', { name: label })).toHaveClass('bg-primary', 'h-8')
    })

    it('navigates through the router on click', async () => {
        const user = userEvent.setup()
        const label = 'Профиль'
        const router = await renderInRouter(<AppLink to="/profile">{label}</AppLink>)

        await user.click(await screen.findByRole('link', { name: label }))

        await vi.waitFor(() => expect(router.state.location.pathname).toBe('/profile'))
        expect(await screen.findByText(PROFILE_CONTENT)).toBeInTheDocument()
    })
})
