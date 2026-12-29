import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'

import { ErrorBoundary } from './ErrorBoundary'

function ThrowError(): never {
    throw new Error('Boom')
}

describe('ErrorBoundary', () => {
    it('renders children when there is no error', () => {
        render(
            <ErrorBoundary>
                <div>Hello world</div>
            </ErrorBoundary>,
            { wrapper: I18nProvider }
        )

        expect(screen.getByText('Hello world')).toBeInTheDocument()
    })

    it('renders fallback when child throws an error', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

        render(
            <ErrorBoundary>
                <ThrowError />
            </ErrorBoundary>,
            { wrapper: I18nProvider }
        )

        expect(screen.getByText(/Что-то пошло не так/i)).toBeInTheDocument()

        consoleError.mockRestore()
    })
})
