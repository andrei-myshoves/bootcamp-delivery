import { createFileRoute, redirect } from '@tanstack/react-router'

import ProfilePage from '@/pages/ProfilePage/ProfilePage'
import { ProfilePageError, ProfilePagePending } from '@/pages/ProfilePage/ProfilePageStates'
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
    pendingMs: 0,
    pendingComponent: ProfilePagePending,
    errorComponent: ProfilePageError,
    component: ProfilePage,
})
