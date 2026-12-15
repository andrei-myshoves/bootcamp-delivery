import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { runInAction } from 'mobx'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { User } from '@/shared/api/ky/entities/auth.api'
import { RootStore } from '@/store/RootStore'

import ProfilePage from './ProfilePage'

const withUser =
    (user: User): Decorator =>
    Story => {
        const store = new RootStore()

        runInAction(() => {
            store.authStore.user = user
            store.authStore.sessionStatus = 'authenticated'
        })

        return (
            <StoreContext value={store}>
                <Story />
            </StoreContext>
        )
    }

const meta: Meta<typeof ProfilePage> = {
    title: 'Pages/ProfilePage',
    component: ProfilePage,
}

export default meta

type Story = StoryObj<typeof ProfilePage>

export const Filled: Story = {
    decorators: [
        withUser({
            _id: '6745f0c2a1b3c4d5e6f70812',
            phone: '89131234567',
            lastname: 'Иванов',
            firstname: 'Иван',
            middlename: 'Иванович',
            email: 'ivan@example.com',
            city: 'Москва',
        }),
    ],
}

export const EmptyOptionalFields: Story = {
    decorators: [withUser({ _id: '6745f0c2a1b3c4d5e6f70812', phone: '+48512345678' })],
}
