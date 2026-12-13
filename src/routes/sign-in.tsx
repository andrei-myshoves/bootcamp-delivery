import { createFileRoute } from '@tanstack/react-router'

import SignInPage from '@/pages/SignInPage/SignInPage'

export const Route = createFileRoute('/sign-in')({
    component: SignInPage,
})
