import { createFileRoute, redirect } from '@tanstack/react-router'

import ProfilePage from '@/pages/ProfilePage/ProfilePage'
import { rootStore } from '@/store/RootStore'

export const Route = createFileRoute('/profile')({
    beforeLoad: async () => {
        await rootStore.authStore.restoreSession()

        if (!rootStore.authStore.isAuthenticated) {
            throw redirect({ to: '/sign-in', replace: true })
        }
    },
    component: ProfilePage,
})
