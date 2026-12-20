import { type ChangeEvent, type FormEvent, type InputHTMLAttributes, useId } from 'react'
import { useIntl } from 'react-intl'

import type { MessageId } from '@/app/i18n'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { getPersonErrors, isPersonValid, toPhoneInput } from '@/shared/lib/checkout-validation'
import type { RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { getPersonErrorMessages } from './checkoutSteps'
import { useFieldErrors } from './useFieldErrors'

type PersonField = keyof RecipientData

interface PersonFieldConfig {
    name: PersonField
    label: MessageId
    placeholder: MessageId
    inputProps?: InputHTMLAttributes<HTMLInputElement>
}

const PERSON_FIELDS: PersonFieldConfig[] = [
    { name: 'lastName', label: 'person.lastName', placeholder: 'person.lastNamePlaceholder' },
    { name: 'firstName', label: 'person.firstName', placeholder: 'person.firstNamePlaceholder' },
    { name: 'middleName', label: 'person.middleName', placeholder: 'person.middleNamePlaceholder' },
    {
        name: 'phone',
        label: 'person.phone',
        placeholder: 'person.phonePlaceholder',
        inputProps: { type: 'tel', inputMode: 'numeric', pattern: '[0-9+() -]*' },
    },
]

const getErrorId = (fieldId: string) => `${fieldId}-error`

interface PersonFormProps {
    value: RecipientData
    onChange: (value: RecipientData) => void
    onBack: () => void
    onContinue: () => void
}

export function PersonForm({ value, onChange, onBack, onContinue }: PersonFormProps) {
    const { formatMessage } = useIntl()
    const fieldIdPrefix = useId()
    const { errors, validateAll, revalidateField } = useFieldErrors(getPersonErrors)
    const errorMessages = getPersonErrorMessages(errors, formatMessage)

    const handleFieldChange = (field: PersonField) => (event: ChangeEvent<HTMLInputElement>) => {
        const updated = {
            ...value,
            [field]: field === 'phone' ? toPhoneInput(event.target.value) : event.target.value,
        }

        onChange(updated)
        revalidateField(field, updated)
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        validateAll(value)

        if (isPersonValid(value)) {
            onContinue()
        }
    }

    return (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 lg:gap-6">
            <div className="flex flex-col gap-4 lg:max-w-85.5 lg:gap-6">
                {PERSON_FIELDS.map(({ name, label, placeholder, inputProps }) => {
                    const fieldId = `${fieldIdPrefix}-${name}`
                    const error = errorMessages[name]

                    return (
                        <div key={name} className="flex flex-col gap-1">
                            <Input
                                {...inputProps}
                                id={fieldId}
                                label={formatMessage({ id: label })}
                                placeholder={formatMessage({ id: placeholder })}
                                value={value[name]}
                                onChange={handleFieldChange(name)}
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
