import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ComponentWrapper } from '@/shared/tests/ComponentWrapper'

import { Header } from './Header'

vi.mock('./Logo', () => ({
    Logo: () => <div>Logo</div>,
}))

vi.mock('@tanstack/react-router', async importOriginal => ({
    ...(await importOriginal<typeof import('@tanstack/react-router')>()),
    Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
        <a href={to} {...props}>
            {children}
        </a>
    ),
}))

describe('Header', () => {
    it('renders the history button and the profile link', () => {
        render(
            <ComponentWrapper>
                <Header />
            </ComponentWrapper>
        )

        expect(
            screen.getByRole('button', {
                name: 'История',
                hidden: true,
            })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('link', {
                name: 'Профиль',
                hidden: true,
            })
        ).toHaveAttribute('href', '/profile')
    })

    it('renders the logout button named by its visible text', () => {
        render(
            <ComponentWrapper>
                <Header />
            </ComponentWrapper>
        )
        expect(
            screen.getByRole('button', {
                name: 'Выйти',
            })
        ).toBeInTheDocument()
    })
})
