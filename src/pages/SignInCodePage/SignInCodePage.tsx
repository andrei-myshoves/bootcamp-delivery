import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { type ChangeEvent, type FormEvent, useEffect, useId, useState } from 'react'
import { Navigate, useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { Logo } from '@/components/layout/header/Logo'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import { formatPhoneInput } from '@/shared/lib/phone-mask'
import type { RequestError } from '@/store/DeliveryCalculatorStore/requestError'
import type { MessageId } from '@/app/i18n'

const NO_BREAK_SPACE = ' '
const SECOND_IN_MS = 1000

const CONFIRM_ERROR_KEYS: Record<RequestError['kind'], MessageId> = {
    rejected: 'auth.signInRejected',
    server: 'auth.signInServerError',
    network: 'common.networkError',
}

const RESEND_ERROR_KEYS: Record<RequestError['kind'], MessageId> = {
    rejected: 'auth.codeRejected',
    server: 'auth.codeServerError',
    network: 'common.networkError',
}

const useSecondsLeft = (sentOtp: { sentAt: number; retryDelay: number } | null): number => {
    const [now, setNow] = useState(() => Date.now())
    const until = sentOtp ? sentOtp.sentAt + sentOtp.retryDelay : null
    const isCounting = until !== null && until > now

    useEffect(() => {
        if (!isCounting) {
            return
        }

        const timer = setInterval(() => setNow(Date.now()), SECOND_IN_MS)

        return () => clearInterval(timer)
    }, [isCounting])

    if (!sentOtp || until === null) {
        return 0
    }

    const secondsLeft = Math.ceil((until - now) / SECOND_IN_MS)

    return Math.min(Math.max(0, secondsLeft), Math.ceil(sentOtp.retryDelay / SECOND_IN_MS))
}

const SignInCodePage = observer(function SignInCodePage() {
    const { authStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const codeId = useId()
    const codeErrorId = `${codeId}-error`

    const [isSubmitted, setIsSubmitted] = useState(false)

    const { sentOtp, code, isConfirmingOtp, confirmOtpError, isRequestingOtp, otpRequestError } = authStore
    const secondsLeft = useSecondsLeft(sentOtp)

    if (!sentOtp) {
        return <Navigate to="/sign-in" replace />
    }

    const isCodeMissing = isSubmitted && !code
    const confirmErrorId = `${codeId}-confirm-error`
    const codeDescriptionId = isCodeMissing ? codeErrorId : confirmOtpError ? confirmErrorId : undefined

    const handleBack = () => {
        void navigate({ to: '/sign-in' })
    }

    const handleCodeChange = (event: ChangeEvent<HTMLInputElement>) => {
        authStore.setCode(event.target.value)
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setIsSubmitted(true)

        if (await authStore.confirmOtp()) {
            void navigate({ to: '/profile', replace: true })
        }
    }

    const handleResend = () => {
        void authStore.requestOtp()
    }

    return (
        <section className="flex w-full flex-col lg:min-h-[calc(100svh-7rem)] lg:items-center lg:justify-center lg:gap-12">
            <div className="hidden lg:block">
                <Logo />
            </div>

            <form noValidate onSubmit={handleSubmit} className="flex w-full flex-col gap-6 lg:w-70 lg:gap-4">
                <div className="flex items-center gap-4 lg:gap-6">
                    <Button
                        type="button"
                        variant="wrapper"
                        size="icon"
                        className="size-6 bg-transparent"
                        aria-label={formatMessage({ id: 'common.back' })}
                        onClick={handleBack}
                    >
                        <ChevronLeft className="size-6" />
                    </Button>

                    <h1 className="text-2xl leading-8 font-bold">{formatMessage({ id: 'auth.code' })}</h1>
                </div>

                <div className="flex flex-col gap-10 lg:gap-6">
                    <div className="flex flex-col gap-6 lg:gap-4">
                        <p className="text-base leading-6 font-medium">
                            {formatMessage(
                                { id: 'auth.codeSent' },
                                {
                                    phone: formatPhoneInput(sentOtp.phone).replaceAll(' ', NO_BREAK_SPACE),
                                }
                            )}
                        </p>

                        <div className="flex flex-col gap-1">
                            <label htmlFor={codeId} className="text-foreground text-sm font-medium">
                                <span className="lg:hidden">{formatMessage({ id: 'auth.codeShort' })}</span>
                                <span className="hidden lg:inline">{formatMessage({ id: 'auth.code' })}</span>
                            </label>

                            <Input
                                id={codeId}
                                placeholder={formatMessage({ id: 'auth.codePlaceholder' })}
                                className="lg:placeholder:text-transparent"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                value={code}
                                onChange={handleCodeChange}
                                aria-invalid={codeDescriptionId ? true : undefined}
                                aria-describedby={codeDescriptionId}
                            />

                            {isCodeMissing && (
                                <p id={codeErrorId} className="text-destructive text-sm">
                                    {formatMessage({ id: 'auth.fillCode' })}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <Button type="submit" size="large" disabled={isConfirmingOtp} aria-busy={isConfirmingOtp}>
                            {isConfirmingOtp
                                ? formatMessage({ id: 'auth.signingIn' })
                                : formatMessage({ id: 'auth.signIn' })}
                        </Button>

                        {confirmOtpError && (
                            <p id={confirmErrorId} role="alert" className="text-destructive text-sm">
                                {formatMessage({ id: CONFIRM_ERROR_KEYS[confirmOtpError.kind] })}
                            </p>
                        )}

                        {secondsLeft > 0 ? (
                            <p className="flex h-13 items-center justify-center text-center text-sm">
                                {formatMessage({ id: 'auth.resendIn' }, { seconds: secondsLeft })}
                            </p>
                        ) : (
                            <Button
                                type="button"
                                variant="wrapper"
                                size="large"
                                disabled={isRequestingOtp}
                                aria-busy={isRequestingOtp}
                                onClick={handleResend}
                            >
                                {isRequestingOtp
                                    ? formatMessage({ id: 'auth.sending' })
                                    : formatMessage({ id: 'auth.resend' })}
                            </Button>
                        )}

                        {otpRequestError && (
                            <p role="alert" className="text-destructive text-sm">
                                {formatMessage({ id: RESEND_ERROR_KEYS[otpRequestError.kind] })}
                            </p>
                        )}
                    </div>
                </div>
            </form>
        </section>
    )
})

export default SignInCodePage
