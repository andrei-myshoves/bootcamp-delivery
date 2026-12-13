import { observer } from 'mobx-react-lite'
import { type ChangeEvent, type FormEvent, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/layout/header/Logo'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import { formatPhoneInput, toApiPhone } from '@/shared/lib/phone-mask'
import type { RequestError } from '@/store/DeliveryCalculatorStore/requestError'

// The number must not break across lines: «+7» alone at the end of a line reads as a different number.
const NO_BREAK_SPACE = '\u00A0'

const REQUEST_ERROR_KEYS: Record<RequestError['kind'], string> = {
    rejected: 'auth.errors.rejected',
    server: 'auth.errors.server',
    network: 'auth.errors.network',
}

const getPhoneErrorKey = (phone: string): string | null => {
    if (!phone) {
        return 'auth.fillPhone'
    }

    return toApiPhone(phone) ? null : 'auth.invalidPhone'
}

/**
 * «Авторизация»: requests a sign-in code for the phone (`POST /auth/otp`). Entering the code is the next screen
 * (BOO-4), so a confirmed request ends here with a message. Desktop is a centred column with the logo; mobile is
 * a left-aligned screen without the logo and calls the button «Продолжить» (Figma).
 */
const SignInPage = observer(function SignInPage() {
    const { authStore } = useStore()
    const { t } = useTranslation()
    const phoneId = useId()
    const phoneErrorId = `${phoneId}-error`

    // The phone is checked from the first submit on, then on every change, so a fixed number loses its error.
    const [isSubmitted, setIsSubmitted] = useState(false)

    const { phone, isRequestingOtp, otpRequestError, sentOtp } = authStore
    const phoneErrorKey = isSubmitted ? getPhoneErrorKey(phone) : null

    const handlePhoneChange = (event: ChangeEvent<HTMLInputElement>) => {
        authStore.setPhone(event.target.value)
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setIsSubmitted(true)

        if (getPhoneErrorKey(phone)) {
            return
        }

        void authStore.requestOtp()
    }

    return (
        <section className="flex w-full flex-col lg:min-h-[calc(100svh-7rem)] lg:items-center lg:justify-center lg:gap-12">
            <div className="hidden lg:block">
                <Logo />
            </div>

            <form noValidate onSubmit={handleSubmit} className="flex w-full flex-col gap-6 lg:w-70 lg:gap-4">
                <h1 className="text-2xl leading-8 font-bold lg:text-center">{t('auth.title')}</h1>

                <div className="flex flex-col gap-10 lg:gap-6">
                    <div className="flex flex-col gap-6 lg:gap-4">
                        <p className="text-base leading-6 font-medium">{t('auth.description')}</p>

                        <div className="flex flex-col gap-1">
                            <Input
                                id={phoneId}
                                label={t('auth.phone')}
                                placeholder={t('auth.phonePlaceholder')}
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                value={phone}
                                onChange={handlePhoneChange}
                                aria-invalid={phoneErrorKey ? true : undefined}
                                aria-describedby={phoneErrorKey ? phoneErrorId : undefined}
                            />

                            {phoneErrorKey && (
                                <p id={phoneErrorId} className="text-destructive text-sm">
                                    {t(phoneErrorKey)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <Button type="submit" size="large" disabled={isRequestingOtp} aria-busy={isRequestingOtp}>
                            {isRequestingOtp ? (
                                t('auth.sending')
                            ) : (
                                <>
                                    <span className="lg:hidden">{t('auth.continue')}</span>
                                    <span className="hidden lg:inline">{t('auth.signIn')}</span>
                                </>
                            )}
                        </Button>

                        {otpRequestError && (
                            <p role="alert" className="text-destructive text-sm">
                                {t(REQUEST_ERROR_KEYS[otpRequestError.kind])}
                            </p>
                        )}

                        {sentOtp && (
                            <p role="status" className="text-sm">
                                {t('auth.codeSent', {
                                    phone: formatPhoneInput(sentOtp.phone).replaceAll(' ', NO_BREAK_SPACE),
                                })}
                            </p>
                        )}
                    </div>
                </div>
            </form>
        </section>
    )
})

export default SignInPage
