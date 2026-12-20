import { observer } from 'mobx-react-lite'
import { type ChangeEvent, type FormEvent, useId, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { Logo } from '@/components/layout/header/Logo'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import { getPhoneRule, toApiPhone } from '@/shared/lib/phone-mask'
import type { RequestError } from '@/store/DeliveryCalculatorStore/requestError'
import type { MessageId } from '@/app/i18n'

const REQUEST_ERROR_KEYS: Record<RequestError['kind'], MessageId> = {
    rejected: 'auth.codeRejected',
    server: 'auth.codeServerError',
    network: 'common.networkError',
}

const getPhoneErrorKey = (phone: string): MessageId | null => {
    if (!/\d/.test(phone)) {
        return 'person.fillPhone'
    }

    return toApiPhone(phone) ? null : 'auth.invalidPhone'
}

const SignInPage = observer(function SignInPage() {
    const { authStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const phoneId = useId()
    const phoneErrorId = `${phoneId}-error`

    const [isSubmitted, setIsSubmitted] = useState(false)

    const { phone, isRequestingOtp, otpRequestError } = authStore
    const phoneErrorKey = isSubmitted ? getPhoneErrorKey(phone) : null

    const handlePhoneChange = (event: ChangeEvent<HTMLInputElement>) => {
        authStore.setPhone(event.target.value)
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setIsSubmitted(true)

        if (getPhoneErrorKey(phone)) {
            return
        }

        if (authStore.isSentOtpActive() || (await authStore.requestOtp())) {
            void navigate({ to: '/sign-in/code' })
        }
    }

    return (
        <section className="flex w-full flex-col lg:min-h-[calc(100svh-7rem)] lg:items-center lg:justify-center lg:gap-12">
            <div className="hidden lg:block">
                <Logo />
            </div>

            <form noValidate onSubmit={handleSubmit} className="flex w-full flex-col gap-6 lg:w-70 lg:gap-4">
                <h1 className="text-2xl leading-8 font-bold lg:text-center">{formatMessage({ id: 'auth.title' })}</h1>

                <div className="flex flex-col gap-10 lg:gap-6">
                    <div className="flex flex-col gap-6 lg:gap-4">
                        <p className="text-base leading-6 font-medium">{formatMessage({ id: 'auth.description' })}</p>

                        <div className="flex flex-col gap-1">
                            <Input
                                id={phoneId}
                                label={formatMessage({ id: 'person.phone' })}
                                placeholder={formatMessage({ id: 'person.phonePlaceholder' })}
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
                                    {formatMessage({ id: phoneErrorKey }, getPhoneRule(phone))}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <Button type="submit" size="large" disabled={isRequestingOtp} aria-busy={isRequestingOtp}>
                            {isRequestingOtp ? (
                                formatMessage({ id: 'auth.sending' })
                            ) : (
                                <>
                                    <span className="lg:hidden">{formatMessage({ id: 'common.continue' })}</span>
                                    <span className="hidden lg:inline">{formatMessage({ id: 'auth.signIn' })}</span>
                                </>
                            )}
                        </Button>

                        {otpRequestError && (
                            <p role="alert" className="text-destructive text-sm">
                                {formatMessage({ id: REQUEST_ERROR_KEYS[otpRequestError.kind] })}
                            </p>
                        )}
                    </div>
                </div>
            </form>
        </section>
    )
})

export default SignInPage
