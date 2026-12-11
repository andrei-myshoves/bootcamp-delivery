import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ComponentWrapper } from '@/shared/tests/ComponentWrapper'

import { Header } from './Header'

vi.mock('./Logo', () => ({
    Logo: () => <div>Logo</div>,
}))

describe('Header', () => {
    it('renders history and profile buttons', () => {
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
            screen.getByRole('button', {
                name: 'Профиль',
                hidden: true,
            })
        ).toBeInTheDocument()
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
