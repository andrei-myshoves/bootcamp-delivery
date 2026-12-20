import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { AddressForm } from './AddressForm'

const meta = {
    title: 'Checkout/AddressForm',
    component: AddressForm,
    decorators: [
        Story => (
            <div className="flex w-full max-w-232 flex-col gap-4 lg:gap-6">
                <Story />
            </div>
        ),
    ],
    args: {
        value: { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' },
        onChange: fn(),
        onBack: fn(),
        onContinue: fn(),
    },
} satisfies Meta<typeof AddressForm>

export default meta

type Story = StoryObj<typeof meta>

export const Pickup: Story = {}

export const Delivery: Story = {
    args: {
        leaveAtDoor: { checked: false, onChange: fn() },
    },
}

export const DeliveryLeftAtDoor: Story = {
    args: {
        leaveAtDoor: { checked: true, onChange: fn() },
    },
}

export const WithErrors: Story = {
    args: {
        value: { street: '', house: 'дом', apartment: '', courierNote: '' },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const continueButton = canvas.getByRole('button', { name: 'Продолжить' })

        await userEvent.click(continueButton)
        await expect(canvas.getByText('Заполните улицу')).toBeVisible()
        continueButton.blur()
    },
}
