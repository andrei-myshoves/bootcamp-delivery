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
import { runInAction } from 'mobx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import type { User } from '@/shared/api/ky/entities/auth.api'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'
import { RootStore } from '@/store/RootStore'

import { ProfilePage, ProfilePageError, ProfilePagePending } from './ProfilePage'

const fullUser: User = {
    _id: '6745f0c2a1b3c4d5e6f70812',
    phone: '89131234567',
    lastname: 'Иванов',
    firstname: 'Иван',
    middlename: 'Иванович',
    email: 'ivan@example.com',
    city: 'Москва',
}

const EDITABLE_LABELS = ['Фамилия', 'Имя', 'Отчество', 'Email', 'Город']
const INVALID_NAME =
    'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'

interface SentRequest {
    method: string
    path: string
    authorization: string | null
    body: unknown
}

describe('ProfilePage', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const sent: SentRequest[] = []
    let store: RootStore

    const answer = (respond: () => Response | Promise<Response>) => {
        fetchMock.mockImplementationOnce(async input => {
            const request = new Request(input)
            const text = await request.clone().text()

            sent.push({
                method: request.method,
                path: new URL(request.url).pathname,
                authorization: request.headers.get('Authorization'),
                body: text ? JSON.parse(text) : null,
            })

            return respond()
        })
    }

    const renderPage = async (user: User) => {
        runInAction(() => {
            store.authStore.user = user
            store.authStore.sessionStatus = 'authenticated'
        })
        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad: () => ({ user }),
                    loader: ({ context }) => ({ formVersion: store.authStore.resetProfileForm(context.user) }),
                    component: ProfilePage,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })

        await act(() => router.load())
        const view = render(
            <StoreContext value={store}>
                <RouterProvider router={router} />
            </StoreContext>,
            { wrapper: I18nProvider }
        )
        await screen.findByRole('heading', { level: 1, name: 'Профиль' })

        return view
    }

    const field = (label: string) => screen.getByLabelText(label)
    const updateButton = () => screen.getByRole('button', { name: /^(Обновить данные|Сохраняем…)$/ })

    beforeEach(() => {
        localStorage.clear()
        localStorage.setItem('sessionToken', 'session-token')
        sent.length = 0
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
        store = new RootStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('fills the form with the signed-in user and lets every field but the phone be edited', async () => {
        await renderPage(fullUser)

        expect(field('Фамилия')).toHaveValue('Иванов')
        expect(field('Имя')).toHaveValue('Иван')
        expect(field('Отчество')).toHaveValue('Иванович')
        expect(field('Телефон')).toHaveValue('+7 913 123 45 67')
        expect(field('Email')).toHaveValue('ivan@example.com')
        expect(field('Город')).toHaveValue('Москва')

        for (const label of EDITABLE_LABELS) {
            expect(field(label)).not.toHaveAttribute('readonly')
        }
        expect(field('Телефон')).toHaveAttribute('readonly')
        expect(updateButton()).toBeEnabled()
    })

    it('leaves missing optional data empty and shows the Email placeholder', async () => {
        await renderPage({ _id: fullUser._id, phone: fullUser.phone })

        for (const label of EDITABLE_LABELS) {
            expect(field(label)).toHaveValue('')
        }
        expect(field('Email')).toHaveAttribute('placeholder', 'Email')
    })

    it.each([
        ['a Russian number', '89131234567', '+7 913 123 45 67'],
        ['a Polish number', '+48512345678', '+48 512 345 678'],
    ])('formats %s like the sign-in mask and keeps it read-only', async (_case, phone, shown) => {
        const user = userEvent.setup()
        await renderPage({ ...fullUser, phone })

        await user.type(field('Телефон'), '999')

        expect(field('Телефон')).toHaveValue(shown)
    })

    it('puts the fields in the DOM in the mobile reading order Фамилия, Имя, Отчество, Город, Телефон, Email', async () => {
        await renderPage(fullUser)

        expect(screen.getAllByRole<HTMLInputElement>('textbox').map(input => input.labels?.[0]?.textContent)).toEqual([
            'Фамилия',
            'Имя',
            'Отчество',
            'Город',
            'Телефон',
            'Email',
        ])
    })

    it('shows no user id', async () => {
        const { container } = await renderPage(fullUser)

        expect(container.innerHTML).not.toContain(fullUser._id)
    })

    it('keeps edits in the form only, without touching the signed-in user before saving', async () => {
        const user = userEvent.setup()
        await renderPage(fullUser)

        await user.clear(field('Город'))
        await user.type(field('Город'), 'Томск')

        expect(field('Город')).toHaveValue('Томск')
        expect(store.authStore.user).toEqual(fullUser)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('shows the existing name rule under each invalid name, linked to the field, and sends nothing', async () => {
        const user = userEvent.setup()
        await renderPage(fullUser)

        await user.clear(field('Фамилия'))
        await user.type(field('Фамилия'), 'Ivanов')
        await user.clear(field('Имя'))
        await user.type(field('Имя'), 'Иван  Иван')
        await user.click(updateButton())

        for (const label of ['Фамилия', 'Имя']) {
            expect(field(label)).toHaveAttribute('aria-invalid', 'true')
            expect(field(label)).toHaveAccessibleDescription(INVALID_NAME)
        }
        expect(field('Отчество')).not.toHaveAttribute('aria-invalid')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('drops the error of a corrected field and keeps the errors of the others', async () => {
        const user = userEvent.setup()
        await renderPage(fullUser)
        await user.clear(field('Фамилия'))
        await user.type(field('Фамилия'), 'Ivanов')
        await user.clear(field('Email'))
        await user.type(field('Email'), 'ivan@')
        await user.click(updateButton())

        expect(field('Email')).toHaveAccessibleDescription('Введите email в формате name@example.com')

        await user.clear(field('Фамилия'))
        await user.type(field('Фамилия'), 'Петров')

        expect(field('Фамилия')).not.toHaveAttribute('aria-invalid')
        expect(field('Email')).toHaveAttribute('aria-invalid', 'true')
    })

    it('accepts empty optional fields', async () => {
        const user = userEvent.setup()
        answer(() => jsonResponse({ success: true, user: { _id: fullUser._id, phone: fullUser.phone } }))
        await renderPage(fullUser)

        for (const label of EDITABLE_LABELS) {
            await user.clear(field(label))
        }
        await user.click(updateButton())

        await screen.findByText('Данные профиля обновлены')
        expect(sent[0].body).toEqual({
            phone: '89131234567',
            profile: { firstname: '', middlename: '', lastname: '', email: '', city: '' },
        })
    })

    it('sends the trimmed values with the Bearer token, blocks the button meanwhile and shows the saved data', async () => {
        const user = userEvent.setup()
        const savedUser = { ...fullUser, lastname: 'Петров', city: 'Томск' }
        let finish: () => void = () => {}
        fetchMock.mockImplementationOnce(async input => {
            const request = new Request(input)
            sent.push({
                method: request.method,
                path: new URL(request.url).pathname,
                authorization: request.headers.get('Authorization'),
                body: JSON.parse(await request.clone().text()),
            })
            await new Promise<void>(resolve => (finish = resolve))

            return jsonResponse({ success: true, user: savedUser })
        })
        await renderPage(fullUser)
        await user.clear(field('Фамилия'))
        await user.type(field('Фамилия'), '  Петров ')
        await user.clear(field('Город'))
        await user.type(field('Город'), ' Томск')

        await user.click(updateButton())

        await vi.waitFor(() => expect(sent).toHaveLength(1))
        for (const label of EDITABLE_LABELS) {
            expect(field(label)).toHaveAttribute('readonly')
        }
        expect(updateButton()).toBeDisabled()
        expect(updateButton()).toHaveAttribute('aria-busy', 'true')
        expect(updateButton()).toHaveTextContent('Сохраняем…')
        await user.click(updateButton())

        finish()

        expect(await screen.findByRole('status')).toHaveTextContent('Данные профиля обновлены')
        expect(sent).toEqual([
            {
                method: 'PATCH',
                path: '/api/v1/users/profile',
                authorization: 'Bearer session-token',
                body: {
                    phone: '89131234567',
                    profile: {
                        firstname: 'Иван',
                        middlename: 'Иванович',
                        lastname: 'Петров',
                        email: 'ivan@example.com',
                        city: 'Томск',
                    },
                },
            },
        ])
        expect(field('Фамилия')).toHaveValue('Петров')
        expect(field('Город')).toHaveValue('Томск')
        expect(store.authStore.user).toEqual(savedUser)
        expect(updateButton()).toBeEnabled()
        expect(field('Фамилия')).not.toHaveAttribute('readonly')
    })

    it.each([
        [
            'a rejected update',
            () => jsonResponse({ message: 'Bad Request', statusCode: 400 }, 400),
            'Не удалось обновить данные. Проверьте значения и попробуйте ещё раз',
        ],
        ['a server error', () => jsonResponse({}, 500), 'Не удалось обновить данные. Попробуйте ещё раз'],
        [
            'a lost connection',
            () => Promise.reject(new TypeError('Failed to fetch')),
            'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз',
        ],
    ])('explains %s under the button, keeps the typed values and lets the user retry', async (_case, fail, message) => {
        const user = userEvent.setup()
        answer(fail)
        await renderPage(fullUser)
        await user.clear(field('Город'))
        await user.type(field('Город'), 'Томск')

        await user.click(updateButton())

        expect(await screen.findByRole('alert')).toHaveTextContent(message)
        expect(screen.queryByText(/Bad Request|Failed to fetch/)).not.toBeInTheDocument()
        expect(field('Город')).toHaveValue('Томск')
        expect(store.authStore.user).toEqual(fullUser)
        expect(screen.queryByRole('status')).not.toBeInTheDocument()

        answer(() => jsonResponse({ success: true, user: { ...fullUser, city: 'Томск' } }))
        await user.click(updateButton())

        expect(await screen.findByRole('status')).toHaveTextContent('Данные профиля обновлены')
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
})

describe('Profile route states', () => {
    const LOADED = 'Profile loaded'

    it('shows the loading state under the profile title', () => {
        render(<ProfilePagePending />, { wrapper: I18nProvider })

        expect(screen.getByRole('heading', { level: 1, name: 'Профиль' })).toBeInTheDocument()
        expect(screen.getByRole('status')).toHaveTextContent('Загружаем профиль…')
    })

    it('explains the failure without technical details and loads the route again on «Повторить»', async () => {
        const user = userEvent.setup()
        let isServerDown = true
        const beforeLoad = vi.fn(() => {
            if (isServerDown) {
                throw new Error('TypeError: Failed to fetch at checkSession (AuthStore.ts:222)')
            }
        })
        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad,
                    errorComponent: ProfilePageError,
                    component: () => LOADED,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })
        await act(() => router.load())
        render(<RouterProvider router={router} />, { wrapper: I18nProvider })

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Не удалось загрузить профиль. Проверьте подключение и попробуйте ещё раз'
        )
        expect(screen.queryByText(/Failed to fetch|AuthStore/)).not.toBeInTheDocument()

        const callsBeforeRetry = beforeLoad.mock.calls.length
        isServerDown = false
        await user.click(screen.getByRole('button', { name: 'Повторить' }))

        expect(await screen.findByText(LOADED)).toBeInTheDocument()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(beforeLoad).toHaveBeenCalledTimes(callsBeforeRetry + 1)
    })
})
