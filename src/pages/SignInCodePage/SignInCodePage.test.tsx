import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { runInAction } from 'mobx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'
import { RootStore } from '@/store/RootStore'

import SignInCodePage from './SignInCodePage'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
    Navigate: ({ to }: { to: string }) => {
        router.navigate({ to, replace: true })

        return null
    },
}))

vi.mock('@/components/layout/header/Logo', () => ({ Logo: () => null }))

const user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567' }

describe('SignInCodePage', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let store: RootStore

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <SignInCodePage />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

    const codeInput = () => screen.getByRole('textbox')
    const signInButton = () => screen.getByRole('button', { name: /^(Войти|Входим…)$/ })

    const sendCode = (sentAt = Date.now(), retryDelay = 120000) => {
        runInAction(() => {
            store.authStore.setPhone('+7 913 123 45 67')
            store.authStore.sentOtp = { phone: '89131234567', retryDelay, sentAt }
        })
    }

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        router.navigate.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new RootStore()
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('shows the number the code was sent to and a one-time-code field', () => {
        sendCode()
        renderPage()

        expect(screen.getByRole('heading', { level: 1, name: 'Проверочный код' })).toBeInTheDocument()
        expect(screen.getByText(/Проверочный код отправлен на номер/).textContent).toBe(
            'Проверочный код отправлен на номер +7 913 123 45 67'
        )
        expect(codeInput()).toHaveAttribute('inputmode', 'numeric')
        expect(codeInput()).toHaveAttribute('autocomplete', 'one-time-code')
    })

    it('shows a Polish number the code was sent to in its own format', () => {
        runInAction(() => {
            store.authStore.setPhone('+48 512 345 678')
            store.authStore.sentOtp = { phone: '+48512345678', retryDelay: 120000, sentAt: Date.now() }
        })
        renderPage()

        expect(screen.getByText(/Проверочный код отправлен на номер/).textContent).toBe(
            'Проверочный код отправлен на номер +48 512 345 678'
        )
    })

    it('sends the user to the phone step when no code was sent', () => {
        renderPage()

        expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in', replace: true })
    })

    it('keeps only digits when the code is typed or pasted whole', async () => {
        const user = userEvent.setup()
        sendCode()
        renderPage()

        await user.type(codeInput(), '12a3')
        expect(codeInput()).toHaveValue('123')

        await user.clear(codeInput())
        await user.click(codeInput())
        await user.paste('345 231')

        expect(codeInput()).toHaveValue('345231')
    })

    it('asks for the code and sends nothing when it is empty', async () => {
        const user = userEvent.setup()
        sendCode()
        renderPage()

        await user.click(signInButton())

        expect(screen.getByText('Введите код из SMS')).toBeInTheDocument()
        expect(codeInput()).toHaveAttribute('aria-invalid', 'true')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('signs in, shows the loading state meanwhile and opens the profile', async () => {
        const userActions = userEvent.setup()
        let finish: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (finish = resolve)).then(() =>
                jsonResponse({ success: true, user, token: 'session-token' })
            )
        )
        sendCode()
        renderPage()
        await userActions.type(codeInput(), '345231')

        await userActions.click(signInButton())

        expect(signInButton()).toBeDisabled()
        expect(signInButton()).toHaveTextContent('Входим…')
        expect(signInButton()).toHaveAttribute('aria-busy', 'true')

        finish()

        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/profile', replace: true }))
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(screen.queryByText('session-token')).not.toBeInTheDocument()
    })

    it.each([
        [
            'a wrong code',
            () => jsonResponse({ message: 'Неверный код', statusCode: 400 }, 400),
            'Не удалось войти. Проверьте код и попробуйте ещё раз',
        ],
        ['a server error', () => jsonResponse({}, 500), 'Не удалось войти. Попробуйте ещё раз'],
    ])('explains %s without the server text and lets the code be corrected', async (_case, response, message) => {
        const userActions = userEvent.setup()
        fetchMock.mockResolvedValueOnce(response())
        sendCode()
        renderPage()
        await userActions.type(codeInput(), '111111')

        await userActions.click(signInButton())

        expect(await screen.findByRole('alert')).toHaveTextContent(message)
        expect(screen.queryByText('Неверный код')).not.toBeInTheDocument()

        await userActions.clear(codeInput())
        await userActions.type(codeInput(), '345231')

        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(signInButton()).toBeEnabled()
    })

    it('explains a lost connection', async () => {
        const userActions = userEvent.setup()
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
        sendCode()
        renderPage()
        await userActions.type(codeInput(), '345231')

        await userActions.click(signInButton())

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз'
        )
    })

    it('counts down until a new code may be requested, then offers to send it', () => {
        vi.useFakeTimers()
        sendCode(Date.now(), 3000)
        renderPage()

        expect(screen.getByText('Отправить код повторно через 3 сек')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Отправить код повторно' })).not.toBeInTheDocument()

        act(() => {
            vi.advanceTimersByTime(1000)
        })
        expect(screen.getByText('Отправить код повторно через 2 сек')).toBeInTheDocument()

        act(() => {
            vi.advanceTimersByTime(2000)
        })
        expect(screen.getByRole('button', { name: 'Отправить код повторно' })).toBeEnabled()
    })

    it('sends a new code and restarts the countdown with the delay from the answer', async () => {
        const userActions = userEvent.setup()
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 60000 }, 201))
        sendCode(Date.now() - 200000)
        renderPage()

        await userActions.click(screen.getByRole('button', { name: 'Отправить код повторно' }))

        expect(await screen.findByText('Отправить код повторно через 60 сек')).toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('returns to the phone step', async () => {
        const userActions = userEvent.setup()
        sendCode()
        renderPage()

        await userActions.click(screen.getByRole('button', { name: 'Назад' }))

        expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in' })
    })
})
