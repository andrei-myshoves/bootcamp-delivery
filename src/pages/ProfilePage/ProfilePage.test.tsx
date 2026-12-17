import '@/app/i18n'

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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { User } from '@/shared/api/ky/entities/auth.api'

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

const LABELS = ['Фамилия', 'Имя', 'Отчество', 'Телефон', 'Email', 'Город']

describe('ProfilePage', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const renderPage = async (user: User) => {
        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad: () => ({ user }),
                    component: ProfilePage,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })

        await act(() => router.load())
        const view = render(<RouterProvider router={router} />)
        await screen.findByRole('heading', { level: 1, name: 'Профиль' })

        return view
    }

    const field = (label: string) => screen.getByLabelText(label)

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('shows the data of the signed-in user under the title', async () => {
        await renderPage(fullUser)

        expect(screen.getByRole('heading', { level: 1, name: 'Профиль' })).toBeInTheDocument()
        expect(field('Фамилия')).toHaveValue('Иванов')
        expect(field('Имя')).toHaveValue('Иван')
        expect(field('Отчество')).toHaveValue('Иванович')
        expect(field('Телефон')).toHaveValue('+7 913 123 45 67')
        expect(field('Email')).toHaveValue('ivan@example.com')
        expect(field('Город')).toHaveValue('Москва')
    })

    it('leaves missing optional data empty and shows the Email placeholder', async () => {
        await renderPage({ _id: fullUser._id, phone: fullUser.phone })

        for (const label of ['Фамилия', 'Имя', 'Отчество', 'Город', 'Email']) {
            expect(field(label)).toHaveValue('')
        }
        expect(field('Email')).toHaveAttribute('placeholder', 'Email')
        expect(field('Фамилия')).not.toHaveAttribute('placeholder')
    })

    it.each([
        ['a Russian number', '89131234567', '+7 913 123 45 67'],
        ['a Polish number', '+48512345678', '+48 512 345 678'],
    ])('formats %s like the sign-in mask', async (_case, phone, shown) => {
        await renderPage({ ...fullUser, phone })

        expect(field('Телефон')).toHaveValue(shown)
    })

    it('makes all six fields read-only, so typing and pasting change nothing', async () => {
        const user = userEvent.setup()
        await renderPage(fullUser)

        for (const label of LABELS) {
            expect(field(label)).toHaveAttribute('readonly')
        }

        await user.type(field('Фамилия'), 'Петров')
        await user.click(field('Город'))
        await user.paste('Томск')

        expect(field('Фамилия')).toHaveValue('Иванов')
        expect(field('Город')).toHaveValue('Москва')
    })

    it('puts the fields in the DOM in the mobile reading order Фамилия, Имя, Отчество, Город, Телефон, Email', async () => {
        const user = userEvent.setup()
        await renderPage(fullUser)
        const mobileOrder = ['Фамилия', 'Имя', 'Отчество', 'Город', 'Телефон', 'Email']

        expect(screen.getAllByRole<HTMLInputElement>('textbox').map(input => input.labels?.[0]?.textContent)).toEqual(
            mobileOrder
        )

        const focused: (string | undefined)[] = []

        for (let step = 0; step < mobileOrder.length; step += 1) {
            await user.tab()
            focused.push((document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent ?? undefined)
        }

        expect(focused).toEqual(mobileOrder)
    })

    it('has no controls besides the read-only fields and sends nothing', async () => {
        await renderPage(fullUser)

        expect(screen.queryByRole('button')).not.toBeInTheDocument()
        expect(screen.queryByText('Обновить данные')).not.toBeInTheDocument()
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('shows no user id', async () => {
        const { container } = await renderPage(fullUser)

        expect(container.innerHTML).not.toContain(fullUser._id)
    })
})

describe('Profile route states', () => {
    const LOADED = 'Profile loaded'

    it('shows the loading state under the profile title', () => {
        render(<ProfilePagePending />)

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
        render(<RouterProvider router={router} />)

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
