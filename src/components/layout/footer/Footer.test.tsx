import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Footer } from './Footer'

const mockLocation = vi.hoisted(() => ({ pathname: '/' }))
const mockNavigate = vi.hoisted(() => vi.fn())

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { price?: string }) => {
            const translations: Record<string, string> = {
                'footer.calculate': 'Расчёт',
                'footer.history': 'История',
                'footer.profile': 'Профиль',
                'footer.total': 'Итого:',
                'footer.totalFrom': `от ${options?.price}`,
            }

            return translations[key] ?? key
        },
    }),
}))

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
        ['/recipient', 'footer.stepRecipient'],
        ['/sender', 'footer.stepSender'],
        ['/pickup-address', 'footer.stepPickupAddress'],
        ['/delivery-address', 'footer.stepDeliveryAddress'],
        ['/delivery-payment', 'footer.stepDeliveryPayment'],
    ])('shows the checkout total panel with the step question on %s', (pathname, titleKey) => {
        mockLocation.pathname = pathname

        render(<Footer />)

        expect(screen.getByText(titleKey)).toBeInTheDocument()
        expect(screen.queryByTestId('footer-tab-calculate')).not.toBeInTheDocument()
    })

    it.each(['/deliverymethod', '/order-review', '/order-success'])('renders no footer on %s', pathname => {
        mockLocation.pathname = pathname

        render(<Footer />)

        expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    })

    it('shows the fallback total in rubles, not kopecks, before a tariff is selected', () => {
        mockLocation.pathname = '/recipient'

        render(<Footer />)

        expect(screen.getByText(/^от 250\s₽$/)).toBeInTheDocument()
    })

    it('renders footer', () => {
        render(<Footer />)

        expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    })

    it('renders three navigation buttons', () => {
        render(<Footer />)

        expect(screen.getByTestId('footer-tab-calculate')).toBeInTheDocument()
        expect(screen.getByTestId('footer-tab-history')).toBeInTheDocument()
        expect(screen.getByTestId('footer-tab-profile')).toBeInTheDocument()
    })

    it('renders all tabs', () => {
        render(<Footer />)

        expect(screen.getByText('Расчёт')).toBeInTheDocument()
        expect(screen.getByText('История')).toBeInTheDocument()
        expect(screen.getByText('Профиль')).toBeInTheDocument()
    })

    it('opens the profile from the «Профиль» tab', async () => {
        const user = userEvent.setup()
        render(<Footer />)

        await user.click(screen.getByTestId('footer-tab-profile'))

        expect(mockNavigate).toHaveBeenCalledWith({ to: '/profile' })
    })

    it('marks the «Профиль» tab as active on /profile', () => {
        mockLocation.pathname = '/profile'

        render(<Footer />)

        expect(screen.getByTestId('footer-tab-profile')).toHaveClass('text-white')
        expect(screen.getByTestId('footer-tab-calculate')).not.toHaveClass('text-white')
        expect(screen.getByTestId('ui-buttons-group-indicator')).toHaveStyle({ transform: 'translateX(200%)' })
    })
})
