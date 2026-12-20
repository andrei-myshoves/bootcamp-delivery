import { useState } from 'react'

interface FieldErrors<Value, Errors extends object> {
    /** Errors to show; a field without a key has not been checked yet. */
    errors: Partial<Errors>
    validateAll: (value: Value) => void
    revalidateField: <Field extends keyof Errors>(field: Field, value: Value) => void
    resetErrors: () => void
}

/**
 * Field errors of a checkout step form («Получатель», «Отправитель», «Откуда забрать», «Куда доставить»).
 *
 * Nothing is shown until «Продолжить» checks the whole form. From then on every field keeps its own error in step
 * with its value: fixing the field removes its error, a still invalid or newly broken value shows it, and the other
 * fields keep theirs until they are changed or the form is checked again. `getErrors` is the step's existing
 * validator, so the errors shown while typing always match the check «Продолжить» runs.
 */
export function useFieldErrors<Value, Errors extends object>(
    getErrors: (value: Value) => Errors
): FieldErrors<Value, Errors> {
    const [errors, setErrors] = useState<Partial<Errors>>({})

    const validateAll = (value: Value) => {
        setErrors(getErrors(value))
    }

    /** Re-checks one changed field; before the first «Продолжить» the form stays quiet. */
    const revalidateField = <Field extends keyof Errors>(field: Field, value: Value) => {
        setErrors(current => {
            if (!(field in current)) {
                return current
            }

            const updated: Partial<Errors> = { ...current }
            updated[field] = getErrors(value)[field]

            return updated
        })
    }

    const resetErrors = () => {
        setErrors({})
    }

    return { errors, validateAll, revalidateField, resetErrors }
}
