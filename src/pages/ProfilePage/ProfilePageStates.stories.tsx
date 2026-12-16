import type { Meta, StoryObj } from '@storybook/react-vite'

import { ProfilePageError, ProfilePagePending } from './ProfilePageStates'

const meta: Meta = {
    title: 'Pages/ProfilePageStates',
}

export default meta

type Story = StoryObj

export const Loading: Story = {
    render: () => <ProfilePagePending />,
}

export const LoadError: Story = {
    render: () => <ProfilePageError />,
}
