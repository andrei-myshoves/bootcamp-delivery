import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { runInAction } from 'mobx'
import { expect, userEvent, within } from 'storybook/test'

import { StoreContext } from '@/app/providers/StoreProvider'
import type { AuthStore } from '@/store/AuthStore'
import { RootStore } from '@/store/RootStore'

import SignInPage from './SignInPage'

/** Provides a store whose sign-in state is set by `prepare`; no request is sent from the stories. */
const withAuthState =
    (prepare: (authStore: AuthStore) => void = () => {}): Decorator =>
    Story => {
        const store = new RootStore()

        runInAction(() => prepare(store.authStore))

        return (
            <StoreContext value={store}>
                <Story />
            </StoreContext>
        )
    }

const meta: Meta<typeof SignInPage> = {
    title: 'Pages/SignInPage',
    component: SignInPage,
}

export default meta

type Story = StoryObj<typeof SignInPage>

/** Figma «Вход в личный кабинет» (desktop) and «Вход» (mobile): an empty phone. */
export const Default: Story = {
    decorators: [withAuthState()],
}

/** Figma mobile «Вход» with a typed number. */
export const Filled: Story = {
    decorators: [withAuthState(authStore => authStore.setPhone('+7 913 123 45 67'))],
}

export const InvalidPhone: Story = {
    decorators: [withAuthState(authStore => authStore.setPhone('+7 913 123'))],
    play: async ({ canvasElement }) => {
        const canvas = within(canvasElement)

        await userEvent.click(canvas.getByRole('button'))
        await expect(canvas.getByText('Введите номер полностью: +7 и 10 цифр')).toBeVisible()
        canvas.getByRole('button').blur()
    },
}

export const Loading: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setPhone('+7 913 123 45 67')
            authStore.isRequestingOtp = true
        }),
    ],
}

export const ApiError: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setPhone('+7 913 123 45 67')
            authStore.otpRequestError = { kind: 'server' }
        }),
    ],
}

export const CodeSent: Story = {
    decorators: [
        withAuthState(authStore => {
            authStore.setPhone('+7 913 123 45 67')
            authStore.sentOtp = { phone: '89131234567', retryDelay: 120000 }
        }),
    ],
}
