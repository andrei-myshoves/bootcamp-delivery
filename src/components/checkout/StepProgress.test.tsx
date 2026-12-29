import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'

import { CHECKOUT_TOTAL_STEPS } from './checkoutSteps'
import { StepProgress } from './StepProgress'

describe('StepProgress', () => {
    it.each([1, 2, 3, 4, 5, 6, 7])('shows step %i of the checkout with a matching bar', step => {
        const { container } = render(<StepProgress step={step} />, { wrapper: I18nProvider })

        expect(screen.getByText(`Шаг ${step} из ${CHECKOUT_TOTAL_STEPS}`)).toBeInTheDocument()
        expect(container.querySelector('.bg-progress-bar')).toHaveStyle({
            width: `${(step / CHECKOUT_TOTAL_STEPS) * 100}%`,
        })
    })
})
