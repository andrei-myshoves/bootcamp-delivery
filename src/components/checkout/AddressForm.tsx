import { type ChangeEvent, type FormEvent, useId } from 'react'
import { useIntl } from 'react-intl'

import type { MessageId } from '@/app/i18n'
import { Button } from '@/components/ui/button/Button'
import { Checkbox } from '@/components/ui/checkbox/Checkbox'
import { InfoTooltip } from '@/components/ui/info-tooltip/InfoTooltip'
import { Input } from '@/components/ui/input/Input'
import { getAddressErrors, isAddressValid, toApartmentInput } from '@/shared/lib/checkout-validation'
import type { AddressData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { getAddressErrorMessages } from './checkoutSteps'
import { useFieldErrors } from './useFieldErrors'

type AddressField = keyof AddressData

const ADDRESS_FIELDS: { name: AddressField; label: MessageId }[] = [
    { name: 'street', label: 'address.street' },
    { name: 'house', label: 'address.house' },
    { name: 'apartment', label: 'address.apartment' },
    { name: 'courierNote', label: 'address.courierNote' },
]

const getErrorId = (fieldId: string) => `${fieldId}-error`

interface LeaveAtDoor {
    checked: boolean
    onChange: (checked: boolean) => void
}

interface AddressFormProps {
    value: AddressData
    onChange: (value: AddressData) => void
    onBack: () => void
    onContinue: () => void
    leaveAtDoor?: LeaveAtDoor
}

export function AddressForm({ value, onChange, onBack, onContinue, leaveAtDoor }: AddressFormProps) {
    const { formatMessage } = useIntl()
    const fieldIdPrefix = useId()
    const leaveAtDoorId = useId()
    const { errors, validateAll, revalidateField } = useFieldErrors(getAddressErrors)
    const errorMessages = getAddressErrorMessages(errors, formatMessage)

    const handleFieldChange = (field: AddressField) => (event: ChangeEvent<HTMLInputElement>) => {
        const updated = {
            ...value,
            [field]: field === 'apartment' ? toApartmentInput(event.target.value) : event.target.value,
        }

        onChange(updated)

        // Once the form was checked, only the changed field's error is updated; the courier note never has one.
        if (field !== 'courierNote') {
            revalidateField(field, updated)
        }
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        validateAll(value)

        if (isAddressValid(value)) {
            onContinue()
        }
    }

    return (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 lg:gap-6">
            <div className="flex flex-col gap-4 lg:max-w-85.5 lg:gap-6">
                {ADDRESS_FIELDS.map(({ name, label }) => {
                    const fieldId = `${fieldIdPrefix}-${name}`
                    const error = errorMessages[name]

                    return (
                        <div key={name} className="flex flex-col gap-1">
                            <Input
                                id={fieldId}
                                label={formatMessage({ id: label })}
                                value={value[name]}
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

                {leaveAtDoor && (
                    <div className="flex items-center gap-2">
                        <Checkbox
                            id={leaveAtDoorId}
                            checked={leaveAtDoor.checked}
                            onCheckedChange={checked => leaveAtDoor.onChange(checked === true)}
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
                )}
            </div>

            <div className="mt-4 flex w-full gap-4 lg:mt-0">
                <Button
                    type="button"
                    variant="secondary"
                    size="large"
                    className="hidden flex-1 lg:flex"
                    onClick={onBack}
                >
                    {formatMessage({ id: 'common.back' })}
                </Button>

                <Button type="submit" size="large" className="flex-1">
                    {formatMessage({ id: 'common.continue' })}
                </Button>
            </div>
        </form>
    )
}
