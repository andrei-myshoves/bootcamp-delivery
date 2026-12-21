import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import DeliveryAddressPage from '@/pages/DeliveryAddressPage/DeliveryAddressPage'
import PickupAddressPage from '@/pages/PickupAddressPage/PickupAddressPage'
import type { AddressData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { RootStore } from '@/store/RootStore'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
}))

interface AddressStep {
    name: string
    Page: ComponentType
    nextStep: string
    addressOf: (store: RootStore) => AddressData
}

// Steps 4 and 5 must accept and reject exactly the same values: every case runs against both pages.
const steps: AddressStep[] = [
    {
        name: '«Откуда забрать»',
        Page: PickupAddressPage,
        nextStep: '/delivery-address',
        addressOf: store => store.deliveryCalculatorStore.pickupAddress,
    },
    {
        name: '«Куда доставить»',
        Page: DeliveryAddressPage,
        nextStep: '/delivery-payment',
        addressOf: store => store.deliveryCalculatorStore.deliveryAddress,
    },
]

describe.each(steps)('address step $name', ({ Page, nextStep, addressOf }) => {
    let store: RootStore

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <Page />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

    const fillAddress = async (user: ReturnType<typeof userEvent.setup>, house: string, apartment: string) => {
        await user.type(screen.getByLabelText('Улица'), 'Новорогожская')
        await user.type(screen.getByLabelText('Дом'), house)
        await user.type(screen.getByLabelText('Квартира'), apartment)
    }

    const continueButton = () => screen.getByRole('button', { name: 'Продолжить' })

    beforeEach(() => {
        localStorage.clear()
        router.navigate.mockReset()
        store = new RootStore()
    })

    it('uses text inputs: the house is free text, the apartment opens a numeric keyboard', () => {
        renderPage()

        expect(screen.getByLabelText('Дом')).not.toHaveAttribute('type', 'number')
        expect(screen.getByLabelText('Квартира')).not.toHaveAttribute('type', 'number')
        expect(screen.getByLabelText('Квартира')).toHaveAttribute('inputmode', 'numeric')
    })

    it.each(['12', '12А', '5/2', '10 корпус 1'])('accepts the house «%s» and keeps it as entered', async house => {
        const user = userEvent.setup()
        renderPage()

        await fillAddress(user, house, '007')
        await user.click(continueButton())

        expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        expect(addressOf(store)).toMatchObject({ house, apartment: '007' })
    })

    it.each(['-1', '1e5', '2E3', '1e-5'])('rejects the house «%s» and stays on the step', async house => {
        const user = userEvent.setup()
        renderPage()

        await fillAddress(user, house, '17')
        await user.click(continueButton())

        expect(screen.getByText('Укажите номер дома, например 12, 12А или 5/2')).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('lets only digits into the apartment and keeps leading zeros', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.type(screen.getByLabelText('Квартира'), '0-0,7.e5А')

        expect(screen.getByLabelText('Квартира')).toHaveValue('0075')
        expect(addressOf(store).apartment).toBe('0075')
    })

    it('rejects an apartment that bypassed the input filter', async () => {
        const user = userEvent.setup()
        store.deliveryCalculatorStore.setPickupAddress({
            street: 'Тверская',
            house: '1',
            apartment: '1e3',
            courierNote: '',
        })
        store.deliveryCalculatorStore.setDeliveryAddress({
            street: 'Тверская',
            house: '1',
            apartment: '1e3',
            courierNote: '',
        })
        renderPage()

        await user.click(continueButton())

        expect(screen.getByText('Укажите номер квартиры цифрами')).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('requires the street, the house and the apartment but not the courier note', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.click(continueButton())

        expect(screen.getByText('Заполните улицу')).toBeInTheDocument()
        expect(screen.getByText('Заполните дом')).toBeInTheDocument()
        expect(screen.getByText('Заполните квартиру')).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('keeps the entered address in the store, so it survives leaving the step and a reload', async () => {
        const user = userEvent.setup()
        const { unmount } = renderPage()

        await fillAddress(user, '10 корпус 1', '007')
        unmount()
        store = new RootStore()
        renderPage()

        expect(screen.getByLabelText('Дом')).toHaveValue('10 корпус 1')
        expect(screen.getByLabelText('Квартира')).toHaveValue('007')
    })

    describe('errors after «Продолжить» follow the fields as they are edited', () => {
        const STREET_REQUIRED = 'Заполните улицу'
        const HOUSE_REQUIRED = 'Заполните дом'
        const HOUSE_INVALID = 'Укажите номер дома, например 12, 12А или 5/2'
        const APARTMENT_REQUIRED = 'Заполните квартиру'

        it('shows nothing while typing before the first check', async () => {
            const user = userEvent.setup()
            renderPage()

            await user.type(screen.getByLabelText('Дом'), '-1')

            expect(screen.queryByText(HOUSE_INVALID)).not.toBeInTheDocument()
            expect(screen.queryByText(HOUSE_REQUIRED)).not.toBeInTheDocument()
        })

        it('removes the error of a fixed field and keeps the errors of the others', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Улица'), 'Новорогожская')

            expect(screen.queryByText(STREET_REQUIRED)).not.toBeInTheDocument()
            expect(screen.getByText(HOUSE_REQUIRED)).toBeInTheDocument()
            expect(screen.getByText(APARTMENT_REQUIRED)).toBeInTheDocument()
        })

        it('keeps the error while the value is still invalid, with the reason that applies now', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Дом'), '-1')

            expect(screen.queryByText(HOUSE_REQUIRED)).not.toBeInTheDocument()
            expect(screen.getByText(HOUSE_INVALID)).toBeInTheDocument()
            expect(screen.getByText(STREET_REQUIRED)).toBeInTheDocument()
        })

        it('shows the error again when a fixed field is broken again', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Дом'), '12')
            expect(screen.queryByText(HOUSE_REQUIRED)).not.toBeInTheDocument()

            await user.clear(screen.getByLabelText('Дом'))

            expect(screen.getByText(HOUSE_REQUIRED)).toBeInTheDocument()
        })

        it('does not touch the errors when only the optional courier note changes', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Заметка для курьера'), 'Домофон 17')

            expect(screen.getByText(STREET_REQUIRED)).toBeInTheDocument()
            expect(screen.getByText(HOUSE_REQUIRED)).toBeInTheDocument()
            expect(screen.getByText(APARTMENT_REQUIRED)).toBeInTheDocument()
        })

        it('checks every field again on the next «Продолжить» and moves on once all are fixed', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())
            await user.type(screen.getByLabelText('Улица'), 'Новорогожская')

            await user.click(continueButton())

            expect(screen.queryByText(STREET_REQUIRED)).not.toBeInTheDocument()
            expect(screen.getByText(HOUSE_REQUIRED)).toBeInTheDocument()
            expect(screen.getByText(APARTMENT_REQUIRED)).toBeInTheDocument()
            expect(router.navigate).not.toHaveBeenCalled()

            await user.type(screen.getByLabelText('Дом'), '24')
            await user.type(screen.getByLabelText('Квартира'), '17')
            await user.click(continueButton())

            expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        })
    })
})

describe('address step field states', () => {
    beforeEach(() => {
        localStorage.clear()
        router.navigate.mockReset()
    })

    it.each([
        ['«Откуда забрать»', PickupAddressPage],
        ['«Куда доставить»', DeliveryAddressPage],
    ])('%s marks only the fields that still have an error as invalid', async (_step, Page) => {
        const user = userEvent.setup()
        render(
            <StoreContext value={new RootStore()}>
                <Page />
            </StoreContext>,
            { wrapper: I18nProvider }
        )
        await user.click(screen.getByRole('button', { name: 'Продолжить' }))

        await user.type(screen.getByLabelText('Улица'), 'Евдокима Огнева')

        expect(screen.getByLabelText('Улица')).not.toHaveAttribute('aria-invalid')
        expect(screen.getByLabelText('Улица')).not.toHaveAttribute('aria-describedby')
        expect(screen.getByLabelText('Дом')).toHaveAttribute('aria-invalid', 'true')
        expect(screen.getByLabelText('Дом')).toHaveAccessibleDescription('Заполните дом')
    })
})
