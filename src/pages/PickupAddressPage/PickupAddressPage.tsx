import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { type ChangeEvent } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { StepProgress } from '@/components/checkout/StepProgress'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { CHECKOUT_TOTAL_STEPS, getAddressErrorMessages } from '@/components/checkout/checkoutSteps'
import { useFieldErrors } from '@/components/checkout/useFieldErrors'
import { getAddressErrors, isAddressValid, toApartmentInput } from '@/shared/lib/checkout-validation'
import { useStore } from '@/hooks/useStore'
import type { AddressData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

const STEP = 4

const PickupAddressPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()

    const { errors, validateAll, revalidateField } = useFieldErrors(getAddressErrors)

    const { pickupAddress, recipient, sender, selectedDeliveryOption } = deliveryCalculatorStore

    const handleBack = () => {
        void navigate({ to: '/sender' })
    }

    /** Saves the changed field and, once the form was checked, updates that field's error only. */
    const changePickupAddress = (field: keyof AddressData, value: string) => {
        const updated = { ...pickupAddress, [field]: value }

        deliveryCalculatorStore.setPickupAddress(updated)

        // The courier note is optional and never has an error.
        if (field !== 'courierNote') {
            revalidateField(field, updated)
        }
    }

    const handleStreetChange = (event: ChangeEvent<HTMLInputElement>) => {
        changePickupAddress('street', event.target.value)
    }

    const handleHouseChange = (event: ChangeEvent<HTMLInputElement>) => {
        changePickupAddress('house', event.target.value)
    }

    const handleApartmentChange = (event: ChangeEvent<HTMLInputElement>) => {
        changePickupAddress('apartment', toApartmentInput(event.target.value))
    }

    const handleCourierNoteChange = (event: ChangeEvent<HTMLInputElement>) => {
        changePickupAddress('courierNote', event.target.value)
    }

    const handleContinue = () => {
        validateAll(pickupAddress)

        if (!isAddressValid(pickupAddress)) {
            return
        }

        void navigate({ to: '/delivery-address' })
    }

    const errorMessages = getAddressErrorMessages(errors, formatMessage)

    const recipientName = `${recipient.lastName} ${recipient.firstName} ${recipient.middleName}`.trim()
    const senderName = `${sender.lastName} ${sender.firstName} ${sender.middleName}`.trim()

    const pickupAddressText = [pickupAddress.street, pickupAddress.house, pickupAddress.apartment]
        .filter(Boolean)
        .join(', ')

    return (
        <div className="w-full">
            <div className="hidden lg:block">
                <CheckoutBreadcrumbs step={STEP} className="mt-10 mb-6" />

                <h1 className="mb-6 text-2xl font-bold">{formatMessage({ id: 'address.pickup' })}</h1>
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

                    <h1 className="text-2xl font-bold">{formatMessage({ id: 'address.pickup' })}</h1>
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
                                label={formatMessage({ id: 'address.street' })}
                                value={pickupAddress.street}
                                onChange={handleStreetChange}
                            />

                            {errorMessages.street && <p className="text-destructive text-sm">{errorMessages.street}</p>}

                            <Input
                                label={formatMessage({ id: 'address.house' })}
                                value={pickupAddress.house}
                                onChange={handleHouseChange}
                            />

                            {errorMessages.house && <p className="text-destructive text-sm">{errorMessages.house}</p>}

                            <Input
                                label={formatMessage({ id: 'address.apartment' })}
                                inputMode="numeric"
                                value={pickupAddress.apartment}
                                onChange={handleApartmentChange}
                            />

                            {errorMessages.apartment && (
                                <p className="text-destructive text-sm">{errorMessages.apartment}</p>
                            )}

                            <Input
                                label={formatMessage({ id: 'address.courierNote' })}
                                value={pickupAddress.courierNote}
                                onChange={handleCourierNoteChange}
                            />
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

                        <p className="mt-1 text-sm">{recipientName || formatMessage({ id: 'common.fillFields' })}</p>

                        {recipient.phone && <p className="mt-1 text-sm">{recipient.phone}</p>}
                    </div>

                    <div className="mt-4">
                        <p className="text-muted-foreground text-sm">{formatMessage({ id: 'person.sender' })}</p>

                        <p className="mt-1 text-sm">{senderName || formatMessage({ id: 'common.fillFields' })}</p>

                        {sender.phone && <p className="mt-1 text-sm">{sender.phone}</p>}
                    </div>

                    <div className="mt-4">
                        <p className="text-muted-foreground text-sm">{formatMessage({ id: 'address.pickup' })}</p>

                        <p className="mt-1 text-sm">
                            {pickupAddressText || formatMessage({ id: 'common.fillFields' })}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default observer(PickupAddressPage)
