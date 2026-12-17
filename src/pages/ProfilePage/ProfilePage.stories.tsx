import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import {
    createMemoryHistory,
    createRootRoute,
    createRoute,
    createRouter,
    Outlet,
    RouterProvider,
} from '@tanstack/react-router'

import type { User } from '@/shared/api/ky/entities/auth.api'

import { ProfilePage, ProfilePageError, ProfilePagePending } from './ProfilePage'

const withProfileRoute =
    (user: User): Decorator =>
    Story => {
        const rootRoute = createRootRoute({ component: Outlet })
        const router = createRouter({
            routeTree: rootRoute.addChildren([
                createRoute({
                    getParentRoute: () => rootRoute,
                    path: '/profile',
                    beforeLoad: () => ({ user }),
                    component: Story,
                }),
            ]),
            history: createMemoryHistory({ initialEntries: ['/profile'] }),
        })

        return <RouterProvider router={router} />
    }

const meta: Meta<typeof ProfilePage> = {
    title: 'Pages/ProfilePage',
    component: ProfilePage,
}

export default meta

type Story = StoryObj<typeof ProfilePage>

export const Filled: Story = {
    decorators: [
        withProfileRoute({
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
    decorators: [withProfileRoute({ _id: '6745f0c2a1b3c4d5e6f70812', phone: '+48512345678' })],
}

export const Loading: Story = {
    render: () => <ProfilePagePending />,
}

export const LoadError: Story = {
    render: () => <ProfilePageError />,
}
