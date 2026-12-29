import { createFileRoute, redirect } from '@tanstack/react-router'

import SignInCodePage from '@/pages/SignInCodePage/SignInCodePage'
import { rootStore } from '@/store/RootStore'

export const Route = createFileRoute('/sign-in_/code')({
    beforeLoad: async () => {
        const { authStore } = rootStore

        await authStore.restoreSession()

        if (authStore.isAuthenticated) {
            throw redirect({ to: '/profile', replace: true })
        }

        if (!authStore.sentOtp) {
            throw redirect({ to: '/sign-in', replace: true })
        }
    },
    component: SignInCodePage,
})
