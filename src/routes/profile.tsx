import { createFileRoute, redirect } from '@tanstack/react-router'

import { ProfilePage, ProfilePageError, ProfilePagePending } from '@/pages/ProfilePage/ProfilePage'
import { rootStore } from '@/store/RootStore'

export const Route = createFileRoute('/profile')({
    beforeLoad: async () => {
        const { authStore } = rootStore

        await authStore.restoreSession()

        if (authStore.sessionStatus === 'unconfirmed') {
            throw new Error('The session could not be confirmed')
        }

        const { user, isAuthenticated } = authStore

        if (!isAuthenticated || !user) {
            throw redirect({ to: '/sign-in', replace: true })
        }

        return { user }
    },
    loader: ({ context }) => ({ formVersion: rootStore.authStore.resetProfileForm(context.user) }),
    pendingMs: 0,
    pendingComponent: ProfilePagePending,
    errorComponent: ProfilePageError,
    component: ProfilePage,
})
