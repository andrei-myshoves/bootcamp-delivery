import { render, screen, within } from '@testing-library/react'
import type { ComponentType } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import DeliveryAddressPage from '@/pages/DeliveryAddressPage/DeliveryAddressPage'
import PickupAddressPage from '@/pages/PickupAddressPage/PickupAddressPage'
import RecipientPage from '@/pages/RecipientPage/RecipientPage'
import SenderPage from '@/pages/SenderPage/SenderPage'
import { RootStore } from '@/store/RootStore'

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => vi.fn(),
}))

const recipient = { lastName: 'Климов', firstName: 'Алексей', middleName: 'Алексеевич', phone: '+7 999 999 99 99' }

const summaryOf = () => {
    const card = screen.getByRole('heading', { name: 'Ваш заказ' }).parentElement

    if (!card) throw new Error('The order summary is not rendered')

    return within(card)
}

describe('order summary of the checkout steps', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it.each<[string, ComponentType, string[]]>([
        ['«Получатель»', RecipientPage, ['Тип доставки', 'Получатель']],
        ['«Отправитель»', SenderPage, ['Тип доставки', 'Получатель', 'Отправитель']],
        ['«Откуда забрать»', PickupAddressPage, ['Тип доставки', 'Получатель', 'Отправитель', 'Откуда забрать']],
        [
            '«Куда доставить»',
            DeliveryAddressPage,
            ['Тип доставки', 'Получатель', 'Отправитель', 'Откуда забрать', 'Куда доставить'],
        ],
    ])('on %s lists the steps up to the current one', (_step, Page, labels) => {
        const store = new RootStore()
        store.deliveryCalculatorStore.setRecipient(recipient)

        render(
            <StoreContext value={store}>
                <Page />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

        expect(
            summaryOf()
                .getAllByRole('term')
                .map(term => term.textContent)
        ).toEqual(labels)
        expect(summaryOf().getByText('Климов Алексей Алексеевич, +7 999 999 99 99')).toBeInTheDocument()
    })
})
