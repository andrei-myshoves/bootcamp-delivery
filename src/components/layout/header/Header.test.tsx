import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { runInAction } from 'mobx'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import { RootStore } from '@/store/RootStore'

import { Header } from './Header'

const mockNavigate = vi.hoisted(() => vi.fn())

vi.mock('./Logo', () => ({
    Logo: () => <div>Logo</div>,
}))

vi.mock('@tanstack/react-router', async importOriginal => ({
    ...(await importOriginal<typeof import('@tanstack/react-router')>()),
    useNavigate: () => mockNavigate,
    Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
        <a href={to} {...props}>
            {children}
        </a>
    ),
}))

const renderHeader = (store: RootStore) =>
    render(
        <StoreContext value={store}>
            <I18nProvider>
                <Header />
            </I18nProvider>
        </StoreContext>
    )

const signedInStore = () => {
    const store = new RootStore()
    localStorage.setItem('sessionToken', 'session-token')

    runInAction(() => {
        store.authStore.user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567' }
        store.authStore.sessionStatus = 'authenticated'
    })

    return store
}

describe('Header', () => {
    beforeEach(() => {
        localStorage.clear()
        mockNavigate.mockReset()
    })

    it('renders the history button and the profile link', () => {
        renderHeader(new RootStore())

        expect(screen.getByRole('button', { name: 'История', hidden: true })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Профиль', hidden: true })).toHaveAttribute('href', '/profile')
    })

    it('does not offer signing out to a guest', () => {
        renderHeader(new RootStore())

        expect(screen.queryByRole('button', { name: 'Выйти', hidden: true })).not.toBeInTheDocument()
    })

    it('shows the logout button, named by its visible text, to a signed-in user', () => {
        renderHeader(signedInStore())

        expect(screen.getByRole('button', { name: 'Выйти', hidden: true })).toBeInTheDocument()
    })

    it('signs out through the auth store, clears the session and opens the home page', async () => {
        const user = userEvent.setup()
        const store = signedInStore()
        const statusesWhenNavigating: string[] = []
        mockNavigate.mockImplementation(() => statusesWhenNavigating.push(store.authStore.sessionStatus))
        renderHeader(store)

        await user.click(screen.getByRole('button', { name: 'Выйти', hidden: true }))

        expect(store.authStore.sessionStatus).toBe('anonymous')
        expect(store.authStore.isAuthenticated).toBe(false)
        expect(store.authStore.user).toBeNull()
        expect(localStorage.getItem('sessionToken')).toBeNull()
        expect(mockNavigate).toHaveBeenCalledWith({ to: '/' })
        expect(statusesWhenNavigating).toEqual(['authenticated'])
        expect(screen.queryByRole('button', { name: 'Выйти', hidden: true })).not.toBeInTheDocument()
    })
})
