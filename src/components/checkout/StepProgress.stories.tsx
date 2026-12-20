import type { Meta, StoryObj } from '@storybook/react-vite'

import { StepProgress } from './StepProgress'

const meta: Meta<typeof StepProgress> = {
    title: 'Checkout/StepProgress',
    component: StepProgress,
}

export default meta

type Story = StoryObj<typeof StepProgress>

export const DeliveryAddressStep: Story = {
    args: { step: 5 },
}

export const DeliveryPaymentStep: Story = {
    args: { step: 6 },
}

export const OrderReviewStep: Story = {
    args: { step: 7 },
}
