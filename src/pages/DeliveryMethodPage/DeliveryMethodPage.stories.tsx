import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { runInAction } from 'mobx'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { DeliveryOption } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { RootStore } from '@/store/RootStore'

import DeliveryMethodPage from './DeliveryMethodPage'

const express: DeliveryOption = {
    id: 'express',
    price: 78000,
    days: 1,
    name: 'Экспресс-доставка до двери',
    type: 'express',
}
const standard: DeliveryOption = { id: 'default', price: 32500, days: 5, name: 'Обычная доставка', type: 'default' }

/** Provides a store with the tariffs of a calculation and, optionally, the tariff chosen earlier. */
const withTariffs =
    (chosen: DeliveryOption | null): Decorator =>
    Story => {
        localStorage.clear()
        const store = new RootStore()

        runInAction(() => {
            store.deliveryCalculatorStore.deliveryOptions = [standard, express]
            store.deliveryCalculatorStore.selectedDeliveryOption = chosen
        })

        return (
            <StoreContext value={store}>
                <Story />
            </StoreContext>
        )
    }

const meta: Meta<typeof DeliveryMethodPage> = {
    title: 'Pages/DeliveryMethodPage',
    component: DeliveryMethodPage,
}

export default meta

type Story = StoryObj<typeof DeliveryMethodPage>

/** Figma «Тип доставки» / «Способ отправки», step 1: each card chooses its tariff and opens the next step. */
export const Default: Story = {
    decorators: [withTariffs(null)],
}

/** Coming back from the next step: the chosen tariff is marked «Выбран». */
export const Selected: Story = {
    decorators: [withTariffs(express)],
}
