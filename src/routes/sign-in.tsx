import { createFileRoute, redirect } from '@tanstack/react-router'

import SignInPage from '@/pages/SignInPage/SignInPage'
import { rootStore } from '@/store/RootStore'

export const Route = createFileRoute('/sign-in')({
    beforeLoad: async () => {
        await rootStore.authStore.restoreSession()

        if (rootStore.authStore.isAuthenticated) {
            throw redirect({ to: '/profile', replace: true })
        }
    },
    component: SignInPage,
})
