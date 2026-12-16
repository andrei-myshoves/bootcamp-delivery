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

import { Button } from './Button'

const renderInRouter = async (content: ReactNode) => {
    const rootRoute = createRootRoute({ component: Outlet })
    const router = createRouter({
        routeTree: rootRoute.addChildren([
            createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => content }),
            createRoute({ getParentRoute: () => rootRoute, path: '/profile', component: () => 'Profile' }),
        ]),
        history: createMemoryHistory({ initialEntries: ['/'] }),
    })

    await act(() => router.load())
    render(<RouterProvider router={router} />)

    return router
}

describe('Button', () => {
    it('renders button with text', () => {
        render(<Button>Click me</Button>)

        expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument()
    })

    it('calls onClick when clicked', async () => {
        const user = userEvent.setup()
        const onClick = vi.fn()

        render(<Button onClick={onClick}>Click me</Button>)

        await user.click(screen.getByRole('button'))

        expect(onClick).toHaveBeenCalledOnce()
    })

    it('does not call onClick when disabled', async () => {
        const user = userEvent.setup()
        const onClick = vi.fn()

        render(
            <Button disabled onClick={onClick}>
                Click me
            </Button>
        )

        await user.click(screen.getByRole('button'))

        expect(onClick).not.toHaveBeenCalled()
    })

    it('renders disabled button', () => {
        render(<Button disabled>Click me</Button>)

        expect(screen.getByRole('button')).toBeDisabled()
    })

    it('renders children', () => {
        render(
            <Button>
                <span>Custom content</span>
            </Button>
        )

        expect(screen.getByText('Custom content')).toBeInTheDocument()
    })

    it('renders a submit button when asked', () => {
        const label = 'Send'
        render(<Button type="submit">{label}</Button>)

        expect(screen.getByRole('button', { name: label })).toHaveAttribute('type', 'submit')
    })

    it('renders a router link with the button styles when href is passed', async () => {
        await renderInRouter(
            <Button href="/profile" variant="wrapper" size="icon" aria-label="Профиль">
                <svg aria-hidden />
            </Button>
        )

        const link = await screen.findByRole('link', { name: 'Профиль' })

        expect(link).toHaveAttribute('href', '/profile')
        expect(link).toHaveClass('rounded-full', 'bg-secondary', 'size-8')
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('navigates through the router when the link button is clicked', async () => {
        const user = userEvent.setup()
        const label = 'Профиль'
        const router = await renderInRouter(<Button href="/profile">{label}</Button>)

        await user.click(await screen.findByRole('link', { name: label }))

        await vi.waitFor(() => expect(router.state.location.pathname).toBe('/profile'))
        expect(await screen.findByText('Profile')).toBeInTheDocument()
    })
})
