import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { runInAction } from 'mobx'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { AuthStore } from '@/store/AuthStore/AuthStore'
import { RootStore } from '@/store/RootStore'

import SignInCodePage from './SignInCodePage'

const COUNTDOWN_DELAY = 60000

const withAuthState =
    (prepare: (authStore: AuthStore) => void = () => {}): Decorator =>
    Story => {
        const store = new RootStore()

        runInAction(() => {
            store.authStore.setPhone('+7 913 123 45 67')
            store.authStore.sentOtp = {
                phone: '89131234567',
                retryDelay: COUNTDOWN_DELAY,
                sentAt: Date.now() + COUNTDOWN_DELAY,
            }
            prepare(store.authStore)
        })

        return (
            <StoreContext value={store}>
                <Story />
            </StoreContext>
        )
    }

const meta: Meta<typeof SignInCodePage> = {
    title: 'Pages/SignInCodePage',
    component: SignInCodePage,
}

export default meta

type Story = StoryObj<typeof SignInCodePage>

export const Default: Story = {
    decorators: [withAuthState()],
}

export const PartiallyFilled: Story = {
    decorators: [withAuthState(authStore => authStore.setCode('345'))],
}

export const Filled: Story = {
    decorators: [withAuthState(authStore => authStore.setCode('345231'))],
}

export const Loading: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setCode('345231')
            authStore.isConfirmingOtp = true
        }),
    ],
}

export const InvalidCode: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setCode('111111')
            authStore.confirmOtpError = { kind: 'rejected', reason: null }
        }),
    ],
}

export const NetworkError: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setCode('345231')
            authStore.confirmOtpError = { kind: 'network' }
        }),
    ],
}

export const ResendAvailable: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.sentOtp = { phone: '89131234567', retryDelay: COUNTDOWN_DELAY, sentAt: 0 }
        }),
    ],
}

export const Resending: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.sentOtp = { phone: '89131234567', retryDelay: COUNTDOWN_DELAY, sentAt: 0 }
            authStore.isRequestingOtp = true
        }),
    ],
}
