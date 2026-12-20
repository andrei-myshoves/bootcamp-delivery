import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { type ChangeEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'
import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { StepProgress } from '@/components/checkout/StepProgress'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { CHECKOUT_TOTAL_STEPS, getPersonErrorMessages } from '@/components/checkout/checkoutSteps'
import { useFieldErrors } from '@/components/checkout/useFieldErrors'
import { getPersonErrors, isPersonValid, toPhoneInput } from '@/shared/lib/checkout-validation'
import { useStore } from '@/hooks/useStore'
import type { RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

const STEP = 3

const SenderPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const { errors, validateAll, revalidateField } = useFieldErrors(getPersonErrors)

    const { sender, recipient, selectedDeliveryOption } = deliveryCalculatorStore

    const errorMessages = getPersonErrorMessages(errors, formatMessage)

    const handleBack = () => {
        void navigate({ to: '/recipient' })
    }

    const handleContinue = () => {
        validateAll(sender)

        if (!isPersonValid(sender)) {
            return
        }

        void navigate({ to: '/pickup-address' })
    }

    /** Saves the changed field and, once the form was checked, updates that field's error only. */
    const changeSender = (field: keyof RecipientData, value: string) => {
        const updated = { ...sender, [field]: value }

        deliveryCalculatorStore.setSender(updated)
        revalidateField(field, updated)
    }

    const handleLastNameChange = (event: ChangeEvent<HTMLInputElement>) => {
        changeSender('lastName', event.target.value)
    }

    const handleFirstNameChange = (event: ChangeEvent<HTMLInputElement>) => {
        changeSender('firstName', event.target.value)
    }

    const handleMiddleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
        changeSender('middleName', event.target.value)
    }

    const handlePhoneChange = (event: ChangeEvent<HTMLInputElement>) => {
        changeSender('phone', toPhoneInput(event.target.value))
    }

    return (
        <div className="w-full">
            <div className="hidden lg:block">
                <CheckoutBreadcrumbs step={STEP} className="mt-10 mb-6" />

                <h1 className="mb-6 text-2xl font-bold">{formatMessage({ id: 'person.sender' })}</h1>
            </div>

            <div className="lg:hidden">
                <div className="mb-6 flex items-center gap-4">
                    <Button
                        variant="wrapper"
                        className="bg-transparent"
                        size="icon"
                        aria-label={formatMessage({ id: 'common.back' })}
                        onClick={handleBack}
                    >
                        <ChevronLeft className="size-6" />
                    </Button>

                    <h1 className="text-2xl font-bold">{formatMessage({ id: 'person.sender' })}</h1>
                </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_482px]">
                <div>
                    <div className="mb-6">
                        <StepProgress
                            label={formatMessage({ id: 'common.step' }, { step: STEP, total: CHECKOUT_TOTAL_STEPS })}
                            step={STEP}
                        />
                    </div>

                    <div className="max-w-118.75">
                        <div className="space-y-4">
                            <Input
                                label={formatMessage({ id: 'person.lastName' })}
                                placeholder={formatMessage({ id: 'person.lastNamePlaceholder' })}
                                value={sender.lastName}
                                onChange={handleLastNameChange}
                            />

                            {errorMessages.lastName && (
                                <p className="text-destructive text-sm">{errorMessages.lastName}</p>
                            )}

                            <Input
                                label={formatMessage({ id: 'person.firstName' })}
                                placeholder={formatMessage({ id: 'person.firstNamePlaceholder' })}
                                value={sender.firstName}
                                onChange={handleFirstNameChange}
                            />

                            {errorMessages.firstName && (
                                <p className="text-destructive text-sm">{errorMessages.firstName}</p>
                            )}

                            <Input
                                label={formatMessage({ id: 'person.middleName' })}
                                placeholder={formatMessage({ id: 'person.middleNamePlaceholder' })}
                                value={sender.middleName}
                                onChange={handleMiddleNameChange}
                            />

                            {errorMessages.middleName && (
                                <p className="text-destructive text-sm">{errorMessages.middleName}</p>
                            )}

                            <Input
                                label={formatMessage({ id: 'person.phone' })}
                                placeholder={formatMessage({ id: 'person.phonePlaceholder' })}
                                type="tel"
                                inputMode="numeric"
                                pattern="[0-9+() -]*"
                                value={sender.phone}
                                onChange={handlePhoneChange}
                            />

                            {errorMessages.phone && <p className="text-destructive text-sm">{errorMessages.phone}</p>}
                        </div>
                    </div>
                    <div className="mt-6 flex w-full gap-3">
                        <Button variant="secondary" size="form" className="hidden flex-1 lg:flex" onClick={handleBack}>
                            {formatMessage({ id: 'common.back' })}
                        </Button>

                        <Button variant="primary" size="form" className="flex-1" onClick={handleContinue}>
                            {formatMessage({ id: 'common.continue' })}
                        </Button>
                    </div>
                </div>

                <div className="bg-muted hidden self-start rounded-3xl px-10 py-6 lg:-mt-29 lg:block">
                    <h2 className="text-2xl font-bold">{formatMessage({ id: 'order.summary' })}</h2>

                    <div className="mt-4">
                        <p className="text-muted-foreground text-sm">{formatMessage({ id: 'deliveryOption.type' })}</p>

                        <p className="mt-1 text-sm">
                            {selectedDeliveryOption?.name ?? formatMessage({ id: 'common.notSelected' })}
                        </p>
                    </div>

                    <div className="mt-4">
                        <p className="text-muted-foreground text-sm">{formatMessage({ id: 'person.recipient' })}</p>

                        <p className="mt-1 text-sm">
                            {recipient.lastName || recipient.firstName || recipient.middleName
                                ? `${recipient.lastName} ${recipient.firstName} ${recipient.middleName}`.trim()
                                : formatMessage({ id: 'common.fillFields' })}
                        </p>

                        {recipient.phone && <p className="mt-1 text-sm">{recipient.phone}</p>}
                    </div>

                    <div className="mt-4">
                        <p className="text-muted-foreground text-sm">{formatMessage({ id: 'person.sender' })}</p>

                        <p className="mt-1 text-sm">
                            {sender.lastName || sender.firstName || sender.middleName
                                ? `${sender.lastName} ${sender.firstName} ${sender.middleName}`.trim()
                                : formatMessage({ id: 'common.fillFields' })}
                        </p>

                        {sender.phone && <p className="mt-1 text-sm">{sender.phone}</p>}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default observer(SenderPage)
