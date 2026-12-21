import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { runInAction } from 'mobx'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import { formatPrice } from '@/shared/lib/order-format'
import type { DeliveryOption } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { RootStore } from '@/store/RootStore'

import DeliveryMethodPage from './DeliveryMethodPage'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
}))

const standard: DeliveryOption = { id: 'default', price: 32500, days: 5, name: 'Обычная доставка', type: 'default' }
const express: DeliveryOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }

/** The two tariffs of a calculation, as the backend returns them: standard first. */
const calculatedOptions = [standard, express]

describe('DeliveryMethodPage', () => {
    let store: RootStore

    const setOptions = (options: DeliveryOption[]) => {
        runInAction(() => {
            store.deliveryCalculatorStore.deliveryOptions = options
        })
    }

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <DeliveryMethodPage />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

    const tariffButtons = () => within(screen.getByRole('list', { name: 'Тарифы доставки' })).getAllByRole('button')
    const tariffButton = (name: RegExp) => screen.getByRole('button', { name })

    beforeEach(() => {
        localStorage.clear()
        router.navigate.mockReset()
        store = new RootStore()
        setOptions(calculatedOptions)
    })

    it('shows every tariff as one button with its name, price and term, express first', () => {
        renderPage()

        const buttons = tariffButtons()

        expect(buttons).toHaveLength(2)
        expect(buttons[0]).toHaveAccessibleName(`Экспресс-доставка, ${formatPrice(78000)}, 1 рабочий день`)
        expect(buttons[1]).toHaveAccessibleName(`Обычная доставка, ${formatPrice(32500)}, 5 рабочих дней`)
    })

    it('has no separate continue control: the card itself is the only action of a tariff', () => {
        renderPage()

        expect(screen.queryByRole('button', { name: 'Продолжить' })).not.toBeInTheDocument()
        expect(screen.getAllByRole('button')).toHaveLength(3) // two tariffs and «Назад» on mobile
    })

    it('chooses the pressed tariff and opens the next step at once', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.click(tariffButton(/^Обычная доставка/))

        expect(store.deliveryCalculatorStore.selectedDeliveryOption).toEqual(standard)
        expect(JSON.parse(localStorage.getItem('selectedDeliveryOption') ?? 'null')).toEqual(standard)
        expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ to: '/recipient' })
    })

    it('marks the chosen tariff after coming back, and only that one', () => {
        store.deliveryCalculatorStore.setSelectedDeliveryOption(express)
        renderPage()

        expect(tariffButton(/^Экспресс-доставка/)).toHaveAccessibleName(
            `Экспресс-доставка, ${formatPrice(78000)}, 1 рабочий день, выбран`
        )
        expect(tariffButton(/^Обычная доставка/)).not.toHaveAccessibleName(/выбран/)
        expect(screen.getAllByText('Выбран')).toHaveLength(1)
    })

    it('replaces the previous choice with another tariff', async () => {
        const user = userEvent.setup()
        store.deliveryCalculatorStore.setSelectedDeliveryOption(express)
        renderPage()

        await user.click(tariffButton(/^Обычная доставка/))

        expect(store.deliveryCalculatorStore.selectedDeliveryOption).toEqual(standard)
        expect(tariffButton(/^Экспресс-доставка/)).not.toHaveAccessibleName(/выбран/)
        expect(tariffButton(/^Обычная доставка/)).toHaveAccessibleName(/выбран$/)
        expect(router.navigate).toHaveBeenCalledWith({ to: '/recipient' })
    })

    it('chooses a tariff from the keyboard with Enter and with Space', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.tab()
        await user.tab()

        expect(tariffButton(/^Экспресс-доставка/)).toHaveFocus()

        await user.keyboard('{Enter}')

        expect(store.deliveryCalculatorStore.selectedDeliveryOption).toEqual(express)

        await user.tab()
        await user.keyboard(' ')

        expect(store.deliveryCalculatorStore.selectedDeliveryOption).toEqual(standard)
        expect(router.navigate).toHaveBeenCalledTimes(2)
    })

    it('shows the new tariffs without a mark when the list is recalculated', () => {
        store.deliveryCalculatorStore.setSelectedDeliveryOption(express)
        renderPage()

        act(() => {
            runInAction(() => {
                store.deliveryCalculatorStore.deliveryOptions = [{ ...standard, id: 'default-2', price: 40000 }]
                store.deliveryCalculatorStore.selectedDeliveryOption = null
            })
        })

        expect(tariffButtons()).toHaveLength(1)
        expect(screen.queryByText('Выбран')).not.toBeInTheDocument()
        expect(tariffButtons()[0]).toHaveAccessibleName(`Обычная доставка, ${formatPrice(40000)}, 5 рабочих дней`)
    })

    it('returns to the calculator with «Назад»', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.click(screen.getByRole('button', { name: 'Назад' }))

        expect(router.navigate).toHaveBeenCalledWith({ to: '/' })
        expect(store.deliveryCalculatorStore.selectedDeliveryOption).toBeNull()
    })

    it.each([
        [1, '1 рабочий день'],
        [2, '2 рабочих дня'],
        [4, '4 рабочих дня'],
        [5, '5 рабочих дней'],
        [11, '11 рабочих дней'],
        [12, '12 рабочих дней'],
        [14, '14 рабочих дней'],
        [15, '15 рабочих дней'],
        [20, '20 рабочих дней'],
        [21, '21 рабочий день'],
        [22, '22 рабочих дня'],
        [24, '24 рабочих дня'],
        [25, '25 рабочих дней'],
        [30, '30 рабочих дней'],
        [31, '31 рабочий день'],
    ])('writes a term of %i days as «%s» on the card and in its accessible name', (days, text) => {
        setOptions([{ ...standard, days }])
        renderPage()

        expect(screen.getByText(text)).toBeInTheDocument()
        expect(tariffButtons()[0]).toHaveAccessibleName(`Обычная доставка, ${formatPrice(32500)}, ${text}`)
    })
})

describe('DeliveryCalculatorStore.setSelectedDeliveryOption', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('refuses a tariff missing from the current list and keeps the previous choice', () => {
        const { deliveryCalculatorStore } = new RootStore()
        runInAction(() => {
            deliveryCalculatorStore.deliveryOptions = [express]
        })

        expect(deliveryCalculatorStore.setSelectedDeliveryOption(express)).toBe(true)
        expect(deliveryCalculatorStore.setSelectedDeliveryOption(standard)).toBe(false)
        expect(deliveryCalculatorStore.selectedDeliveryOption).toEqual(express)
        expect(JSON.parse(localStorage.getItem('selectedDeliveryOption') ?? 'null')).toEqual(express)
    })

    it('keeps the tariff of the current list, not a stale copy with the same id', () => {
        const { deliveryCalculatorStore } = new RootStore()
        runInAction(() => {
            deliveryCalculatorStore.deliveryOptions = [express]
        })

        deliveryCalculatorStore.setSelectedDeliveryOption({ ...express, price: 1 })

        expect(deliveryCalculatorStore.selectedDeliveryOption).toEqual(express)
    })
})
