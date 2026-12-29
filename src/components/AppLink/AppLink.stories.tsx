import type { Meta, StoryObj } from '@storybook/react-vite'
import { User } from 'lucide-react'

import { AppLink } from './AppLink'

const meta: Meta<typeof AppLink> = {
    title: 'UI/AppLink',
    component: AppLink,
}

export default meta

type Story = StoryObj<typeof AppLink>

const LABEL = 'Профиль'

export const Primary: Story = {
    render: () => <AppLink to="/profile">{LABEL}</AppLink>,
}

export const WrapperIcon: Story = {
    render: () => (
        <AppLink to="/profile" variant="wrapper" size="icon" aria-label={LABEL}>
            <User size={18} />
        </AppLink>
    ),
}
