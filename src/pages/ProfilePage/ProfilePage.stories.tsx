import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    Outlet,
    RouterProvider,
} from '@tanstack/react-router'
import { runInAction } from 'mobx'
import { expect, userEvent, within } from 'storybook/test'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { User } from '@/shared/api/ky/entities/auth.api'
import type { AuthStore } from '@/store/AuthStore/AuthStore'
import { RootStore } from '@/store/RootStore'

import { ProfilePage, ProfilePageError, ProfilePagePending } from './ProfilePage'

const fullUser: User = {
    _id: '6745f0c2a1b3c4d5e6f70812',
    phone: '89131234567',
    lastname: 'Иванов',
    firstname: 'Иван',
    middlename: 'Иванович',
    email: 'ivan@example.com',
    city: 'Москва',
}

const withProfileRoute =
    (user: User, prepare: (authStore: AuthStore) => void = () => {}): Decorator =>
    Story => {
        const store = new RootStore()

        runInAction(() => {
            store.authStore.user = user
            store.authStore.sessionStatus = 'authenticated'
        })

        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad: () => ({ user }),
                    loader: ({ context }) => {
                        const formVersion = store.authStore.resetProfileForm(context.user)
                        runInAction(() => prepare(store.authStore))

                        return { formVersion }
                    },
                    component: Story,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })

        return (
            <StoreContext value={store}>
                <RouterProvider router={router} />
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
    decorators: [withProfileRoute(fullUser)],
}

export const EmptyOptionalFields: Story = {
    decorators: [withProfileRoute({ _id: '6745f0c2a1b3c4d5e6f70812', phone: '+48512345678' })],
}

export const ValidationErrors: Story = {
    decorators: [
        withProfileRoute(fullUser, authStore => {
            authStore.setProfileField('lastname', 'Ivanов')
            authStore.setProfileField('email', 'ivan@')
        }),
    ],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)
        const update = await canvas.findByRole('button', { name: 'Обновить данные' })

        await userEvent.click(update)
        await expect(canvas.getByLabelText('Фамилия')).toHaveAttribute('aria-invalid', 'true')
        await expect(canvas.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
        update.blur()
    },
}

export const Saving: Story = {
    decorators: [
        withProfileRoute(fullUser, authStore => {
            authStore.isUpdatingProfile = true
        }),
    ],
}

export const SaveError: Story = {
    decorators: [
        withProfileRoute(fullUser, authStore => {
            authStore.profileUpdateError = { kind: 'server' }
        }),
    ],
}

export const Saved: Story = {
    decorators: [
        withProfileRoute(fullUser, authStore => {
            authStore.isProfileUpdated = true
        }),
    ],
}

export const Loading: Story = {
    render: () => <ProfilePagePending />,
}

export const LoadError: Story = {
    render: () => <ProfilePageError />,
}
