import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'

import { PersonForm } from './PersonForm'

const meta = {
    title: 'Checkout/PersonForm',
    component: PersonForm,
    decorators: [
        Story => (
            <div className="flex w-full max-w-232 flex-col gap-4 lg:gap-6">
                <Story />
            </div>
        ),
    ],
    args: {
        value: { lastName: '', firstName: '', middleName: '', phone: '' },
        onChange: fn(),
        onBack: fn(),
        onContinue: fn(),
    },
} satisfies Meta<typeof PersonForm>

export default meta

type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const Filled: Story = {
    args: {
        value: { lastName: 'Климов', firstName: 'Алексей', middleName: 'Алексеевич', phone: '+7 999 999 99 99' },
    },
}

export const WithErrors: Story = {
    args: {
        value: { lastName: 'Ivanов', firstName: '', middleName: '', phone: '+7 999' },
    },
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const continueButton = canvas.getByRole('button', { name: 'Продолжить' })

        await userEvent.click(continueButton)
        await expect(canvas.getByText('Заполните имя')).toBeVisible()
        continueButton.blur()
    },
}
