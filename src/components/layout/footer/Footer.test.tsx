import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'

import { Footer } from './Footer'

const mockLocation = vi.hoisted(() => ({ pathname: '/' }))
const mockNavigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', () => ({
    useLocation: () => mockLocation,
    useNavigate: () => mockNavigate,
}))

describe('Footer', () => {
    beforeEach(() => {
        mockLocation.pathname = '/'
        mockNavigate.mockReset()
    })

    it.each([
        ['/recipient', 'Кто получатель?'],
        ['/sender', 'Кто отправитель?'],
        ['/pickup-address', 'Откуда забрать?'],
        ['/delivery-address', 'Куда доставить?'],
        ['/delivery-payment', 'Кто оплачивает доставку?'],
    ])('shows the checkout total panel with the step question on %s', (pathname, stepQuestion) => {
        mockLocation.pathname = pathname

        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByText(stepQuestion)).toBeInTheDocument()
        expect(screen.queryByTestId('footer-tab-calculate')).not.toBeInTheDocument()
    })

    it.each(['/deliverymethod', '/order-review', '/order-success'])('renders no footer on %s', pathname => {
        mockLocation.pathname = pathname

        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    })

    it('shows the fallback total in rubles, not kopecks, before a tariff is selected', () => {
        mockLocation.pathname = '/recipient'

        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByText(/^от 250\s₽$/)).toBeInTheDocument()
    })

    it('renders footer', () => {
        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    })

    it('renders three navigation buttons', () => {
        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByTestId('footer-tab-calculate')).toBeInTheDocument()
        expect(screen.getByTestId('footer-tab-history')).toBeInTheDocument()
        expect(screen.getByTestId('footer-tab-profile')).toBeInTheDocument()
    })

    it('renders all tabs', () => {
        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByText('Расчёт')).toBeInTheDocument()
        expect(screen.getByText('История')).toBeInTheDocument()
        expect(screen.getByText('Профиль')).toBeInTheDocument()
    })

    it('opens the profile from the «Профиль» tab', async () => {
        const user = userEvent.setup()
        render(<Footer />, { wrapper: I18nProvider })

        await user.click(screen.getByTestId('footer-tab-profile'))

        expect(mockNavigate).toHaveBeenCalledWith({ to: '/profile' })
    })

    it('marks the «Профиль» tab as active on /profile', () => {
        mockLocation.pathname = '/profile'

        render(<Footer />, { wrapper: I18nProvider })

        expect(screen.getByTestId('footer-tab-profile')).toHaveClass('text-white')
        expect(screen.getByTestId('footer-tab-calculate')).not.toHaveClass('text-white')
        expect(screen.getByTestId('ui-buttons-group-indicator')).toHaveStyle({ transform: 'translateX(200%)' })
    })
})
