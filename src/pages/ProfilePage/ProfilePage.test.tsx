import '@/app/i18n'

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { runInAction } from 'mobx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { User } from '@/shared/api/ky/entities/auth.api'
import { RootStore } from '@/store/RootStore'

import ProfilePage from './ProfilePage'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    Navigate: ({ to, replace }: { to: string; replace?: boolean }) => {
        router.navigate({ to, replace })

        return null
    },
}))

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
    let store: RootStore

    const signIn = (user: User) => {
        runInAction(() => {
            store.authStore.user = user
            store.authStore.sessionStatus = 'authenticated'
        })
    }

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <ProfilePage />
            </StoreContext>
        )

    const field = (label: string) => screen.getByLabelText(label)

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        router.navigate.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        store = new RootStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('shows the data of the signed-in user under the title', () => {
        signIn(fullUser)
        renderPage()

        expect(screen.getByRole('heading', { level: 1, name: 'Профиль' })).toBeInTheDocument()
        expect(field('Фамилия')).toHaveValue('Иванов')
        expect(field('Имя')).toHaveValue('Иван')
        expect(field('Отчество')).toHaveValue('Иванович')
        expect(field('Телефон')).toHaveValue('+7 913 123 45 67')
        expect(field('Email')).toHaveValue('ivan@example.com')
        expect(field('Город')).toHaveValue('Москва')
    })

    it('leaves missing optional data empty and shows the Email placeholder', () => {
        signIn({ _id: fullUser._id, phone: fullUser.phone })
        renderPage()

        for (const label of ['Фамилия', 'Имя', 'Отчество', 'Город', 'Email']) {
            expect(field(label)).toHaveValue('')
        }
        expect(field('Email')).toHaveAttribute('placeholder', 'Email')
        expect(field('Фамилия')).not.toHaveAttribute('placeholder')
    })

    it.each([
        ['a Russian number', '89131234567', '+7 913 123 45 67'],
        ['a Polish number', '+48512345678', '+48 512 345 678'],
    ])('formats %s like the sign-in mask without changing the stored value', (_case, phone, shown) => {
        signIn({ ...fullUser, phone })
        renderPage()

        expect(field('Телефон')).toHaveValue(shown)
        expect(store.authStore.user?.phone).toBe(phone)
    })

    it('makes all six fields read-only, so typing and pasting change nothing', async () => {
        const user = userEvent.setup()
        signIn(fullUser)
        renderPage()

        for (const label of LABELS) {
            expect(field(label)).toHaveAttribute('readonly')
        }

        await user.type(field('Фамилия'), 'Петров')
        await user.click(field('Город'))
        await user.paste('Томск')

        expect(field('Фамилия')).toHaveValue('Иванов')
        expect(field('Город')).toHaveValue('Москва')
        expect(store.authStore.user).toEqual(fullUser)
    })

    it('puts the fields in the DOM in the mobile reading order Фамилия, Имя, Отчество, Город, Телефон, Email', async () => {
        const user = userEvent.setup()
        signIn(fullUser)
        renderPage()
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

    it('shows «Обновить данные» disabled and sends nothing when it is pressed', async () => {
        const user = userEvent.setup()
        signIn(fullUser)
        renderPage()
        const update = screen.getByRole('button', { name: 'Обновить данные' })

        expect(update).toBeDisabled()

        await user.click(update)

        expect(fetchMock).not.toHaveBeenCalled()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('shows no user id', () => {
        signIn(fullUser)
        const { container } = renderPage()

        expect(container.innerHTML).not.toContain(fullUser._id)
    })

    it('opens the sign-in instead of an empty profile when there is no user', () => {
        const { container } = renderPage()

        expect(router.navigate).toHaveBeenCalledWith({ to: '/sign-in', replace: true })
        expect(container).toBeEmptyDOMElement()
    })
})
