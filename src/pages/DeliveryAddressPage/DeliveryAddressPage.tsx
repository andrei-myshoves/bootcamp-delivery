import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { type ChangeEvent, useId } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { OrderSummaryCard, type OrderSummaryRow } from '@/components/checkout/OrderSummaryCard'
import { StepProgress } from '@/components/checkout/StepProgress'
import { useOrderSummaryRows } from '@/components/checkout/useOrderSummaryRows'
import { Button } from '@/components/ui/button/Button'
import { Checkbox } from '@/components/ui/checkbox/Checkbox'
import { InfoTooltip } from '@/components/ui/info-tooltip/InfoTooltip'
import { Input } from '@/components/ui/input/Input'
import { CHECKOUT_TOTAL_STEPS, getAddressErrorMessages } from '@/components/checkout/checkoutSteps'
import { useFieldErrors } from '@/components/checkout/useFieldErrors'
import { useStore } from '@/hooks/useStore'
import { getAddressErrors, isAddressValid, toApartmentInput } from '@/shared/lib/checkout-validation'
import type { AddressData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

type AddressField = keyof AddressData

const STEP = 5

const getErrorId = (fieldId: string) => `${fieldId}-error`

const DeliveryAddressPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const fieldIdPrefix = useId()
    const leaveAtDoorId = useId()

    const { errors, validateAll, revalidateField } = useFieldErrors(getAddressErrors)

    const { deliveryAddress, leaveAtDoor } = deliveryCalculatorStore
    const baseSummaryRows = useOrderSummaryRows()
    const errorMessages = getAddressErrorMessages(errors, formatMessage)

    const addressFields: { name: AddressField; label: string }[] = [
        { name: 'street', label: formatMessage({ id: 'address.street' }) },
        { name: 'house', label: formatMessage({ id: 'address.house' }) },
        { name: 'apartment', label: formatMessage({ id: 'address.apartment' }) },
        { name: 'courierNote', label: formatMessage({ id: 'address.courierNote' }) },
    ]

    const summaryRows: OrderSummaryRow[] = [...baseSummaryRows]

    if (leaveAtDoor) {
        summaryRows.push({
            label: formatMessage({ id: 'address.note' }),
            value: formatMessage({ id: 'address.leaveAtDoor' }),
        })
    }

    const handleBack = () => {
        void navigate({ to: '/pickup-address' })
    }

    const handleFieldChange = (field: AddressField) => (event: ChangeEvent<HTMLInputElement>) => {
        const updated = {
            ...deliveryAddress,
            [field]: field === 'apartment' ? toApartmentInput(event.target.value) : event.target.value,
        }

        deliveryCalculatorStore.setDeliveryAddress(updated)

        // Once the form was checked, only the changed field's error is updated; the courier note never has one.
        if (field !== 'courierNote') {
            revalidateField(field, updated)
        }
    }

    const handleLeaveAtDoorChange = (checked: boolean | 'indeterminate') => {
        deliveryCalculatorStore.setLeaveAtDoor(checked === true)
    }

    const handleContinue = () => {
        validateAll(deliveryAddress)

        if (!isAddressValid(deliveryAddress)) {
            return
        }

        void navigate({ to: '/delivery-payment' })
    }

    return (
        <div className="w-full">
            <div className="mb-6 flex items-center gap-4 lg:hidden">
                <Button
                    variant="wrapper"
                    className="bg-transparent"
                    size="icon"
                    aria-label={formatMessage({ id: 'common.back' })}
                    onClick={handleBack}
                >
                    <ChevronLeft className="size-6" />
                </Button>

                <h1 className="text-2xl leading-8 font-bold">{formatMessage({ id: 'address.delivery' })}</h1>
            </div>

            <div className="lg:mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_482px] lg:items-start lg:gap-4">
                <div className="flex flex-col gap-4 lg:gap-6">
                    <CheckoutBreadcrumbs step={STEP} className="hidden lg:block" />

                    <h1 className="hidden text-2xl leading-8 font-bold lg:block">
                        {formatMessage({ id: 'address.delivery' })}
                    </h1>

                    <StepProgress
                        label={formatMessage({ id: 'common.step' }, { step: STEP, total: CHECKOUT_TOTAL_STEPS })}
                        step={STEP}
                    />

                    <div className="flex flex-col gap-4 lg:max-w-85.5 lg:gap-6">
                        {addressFields.map(({ name, label }) => {
                            const fieldId = `${fieldIdPrefix}-${name}`
                            const error = errorMessages[name]

                            return (
                                <div key={name} className="flex flex-col gap-1">
                                    <Input
                                        id={fieldId}
                                        label={label}
                                        value={deliveryAddress[name]}
                                        onChange={handleFieldChange(name)}
                                        inputMode={name === 'apartment' ? 'numeric' : undefined}
                                        aria-invalid={error ? true : undefined}
                                        aria-describedby={error ? getErrorId(fieldId) : undefined}
                                    />

                                    {error && (
                                        <p id={getErrorId(fieldId)} className="text-destructive text-sm">
                                            {error}
                                        </p>
                                    )}
                                </div>
                            )
                        })}

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id={leaveAtDoorId}
                                checked={leaveAtDoor}
                                onCheckedChange={handleLeaveAtDoorChange}
                            />

                            <label htmlFor={leaveAtDoorId} className="cursor-pointer text-base leading-6 font-medium">
                                {formatMessage({ id: 'address.leaveAtDoor' })}
                            </label>

                            <InfoTooltip
                                title={formatMessage({ id: 'address.contactlessTitle' })}
                                description={formatMessage({ id: 'address.contactlessDescription' })}
                                triggerLabel={formatMessage({ id: 'address.contactlessTriggerLabel' })}
                                closeLabel={formatMessage({ id: 'address.contactlessCloseLabel' })}
                            />
                        </div>
                    </div>

                    <div className="mt-4 flex w-full gap-4 lg:mt-0">
                        <Button variant="secondary" size="large" className="hidden flex-1 lg:flex" onClick={handleBack}>
                            {formatMessage({ id: 'common.back' })}
                        </Button>

                        <Button variant="primary" size="large" className="flex-1" onClick={handleContinue}>
                            {formatMessage({ id: 'common.continue' })}
                        </Button>
                    </div>
                </div>

                <OrderSummaryCard
                    title={formatMessage({ id: 'order.summary' })}
                    rows={summaryRows}
                    className="hidden lg:flex"
                />
            </div>
        </div>
    )
}

export default observer(DeliveryAddressPage)
