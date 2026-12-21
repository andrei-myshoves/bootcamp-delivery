import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'
import { RootStore } from '@/store/RootStore'

import SignInPage from './SignInPage'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
}))

vi.mock('@/components/layout/header/Logo', () => ({ Logo: () => null }))

const PHONE_INVALID = 'Введите номер полностью: +7 и 10 цифр'

describe('SignInPage', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let store: RootStore

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <SignInPage />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

    const phoneInput = () => screen.getByLabelText('Телефон')
    const submitButton = () => screen.getByRole('button')

    beforeEach(() => {
        fetchMock.mockReset()
        router.navigate.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new RootStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('shows the phone field as a telephone input with the +7 placeholder', () => {
        renderPage()

        expect(screen.getByRole('heading', { level: 1, name: 'Авторизация' })).toBeInTheDocument()
        expect(phoneInput()).toHaveAttribute('type', 'tel')
        expect(phoneInput()).toHaveAttribute('placeholder', '+7')
        expect(phoneInput()).toHaveAttribute('autocomplete', 'tel')
    })

    it('formats the number while it is typed', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.type(phoneInput(), '89131234567')

        expect(phoneInput()).toHaveValue('+7 913 123 45 67')
    })

    it('asks for the phone and sends nothing when it is empty', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.click(submitButton())

        expect(screen.getByText('Заполните телефон')).toBeInTheDocument()
        expect(phoneInput()).toHaveAttribute('aria-invalid', 'true')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('rejects an incomplete number, then drops the error once the number is complete', async () => {
        const user = userEvent.setup()
        renderPage()
        await user.type(phoneInput(), '913123')

        await user.click(submitButton())

        expect(screen.getByText(PHONE_INVALID)).toBeInTheDocument()
        expect(phoneInput()).toHaveAccessibleDescription(PHONE_INVALID)
        expect(fetchMock).not.toHaveBeenCalled()

        await user.type(phoneInput(), '4567')

        expect(screen.queryByText(PHONE_INVALID)).not.toBeInTheDocument()
        expect(phoneInput()).not.toHaveAttribute('aria-invalid')
    })

    it('takes a Polish number typed with +48 and asks for its 9 digits while it is incomplete', async () => {
        const user = userEvent.setup()
        renderPage()
        await user.type(phoneInput(), '+48512345')

        await user.click(submitButton())

        expect(phoneInput()).toHaveValue('+48 512 345')
        expect(phoneInput()).toHaveAccessibleDescription('Введите номер полностью: +48 и 9 цифр')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('requests the code for a pasted Polish number in the +48 format', async () => {
        const user = userEvent.setup()
        fetchMock.mockImplementationOnce(async input => {
            const body: unknown = await new Request(input).clone().json()
            expect(body).toEqual({ phone: '+48512345678' })

            return jsonResponse({ success: true, retryDelay: 120000 }, 201)
        })
        renderPage()
        await user.click(phoneInput())
        await user.paste('+48 512 345 678')

        expect(phoneInput()).toHaveValue('+48 512 345 678')

        await user.click(submitButton())

        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in/code' }))
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('shows the loading state and blocks the button while the code is requested', async () => {
        const user = userEvent.setup()
        let answer: (response: Response) => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise(resolve => (answer = resolve)))
        renderPage()
        await user.type(phoneInput(), '9131234567')

        await user.click(submitButton())

        expect(submitButton()).toBeDisabled()
        expect(submitButton()).toHaveAttribute('aria-busy', 'true')
        expect(submitButton()).toHaveTextContent('Отправляем код…')

        answer(jsonResponse({ success: true, retryDelay: 120000 }, 201))

        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in/code' }))
        expect(submitButton()).toBeEnabled()
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it.each([
        [
            'a rejected request',
            () => jsonResponse({ message: ['phone must be a string'] }, 400),
            'Не удалось отправить код. Проверьте номер и попробуйте ещё раз',
        ],
        ['a server error', () => jsonResponse({}, 500), 'Не удалось отправить код. Попробуйте ещё раз'],
    ])('explains %s without the server text and lets the user try again', async (_case, response, message) => {
        const user = userEvent.setup()
        fetchMock.mockResolvedValueOnce(response())
        renderPage()
        await user.type(phoneInput(), '9131234567')

        await user.click(submitButton())

        expect(await screen.findByRole('alert')).toHaveTextContent(message)
        expect(screen.queryByText(/phone must be/)).not.toBeInTheDocument()
        expect(submitButton()).toBeEnabled()

        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 120000 }, 201))
        await user.click(submitButton())

        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in/code' }))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('goes back to the code step without a new request while the sent code is still valid', async () => {
        const user = userEvent.setup()
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, retryDelay: 120000 }, 201))
        renderPage()
        await user.type(phoneInput(), '9131234567')
        await user.click(submitButton())
        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledTimes(1))

        await user.click(submitButton())

        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalledTimes(2))
        expect(router.navigate).toHaveBeenLastCalledWith({ to: '/sign-in/code' })
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('explains a lost connection', async () => {
        const user = userEvent.setup()
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
        renderPage()
        await user.type(phoneInput(), '9131234567')

        await user.click(submitButton())

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз'
        )
    })
})
