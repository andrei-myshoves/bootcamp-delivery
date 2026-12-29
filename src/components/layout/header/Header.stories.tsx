import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { runInAction } from 'mobx'

import { StoreContext } from '@/app/providers/StoreProvider'
import { RootStore } from '@/store/RootStore'

import { Header } from './Header'

const withSession =
    (isSignedIn: boolean): Decorator =>
    Story => {
        const store = new RootStore()

        if (isSignedIn) {
            runInAction(() => {
                store.authStore.user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567' }
                store.authStore.sessionStatus = 'authenticated'
            })
        }

        return (
            <StoreContext value={store}>
                <Story />
            </StoreContext>
        )
    }

const meta: Meta<typeof Header> = {
    title: 'Layout/Header',
    component: Header,
}

export default meta

type Story = StoryObj<typeof Header>

export const Default: Story = {
    decorators: [withSession(true)],
}

export const Guest: Story = {
    decorators: [withSession(false)],
}
