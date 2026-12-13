const NATIONAL_NUMBER_LENGTH = 10
const DIGIT_GROUPS = [3, 3, 2, 2]

/**
 * Digits after the country code. Both «+7 913…» and «8 913…» are typed or pasted for a Russian number, so a
 * leading 7 or 8 is the country or trunk code; a number typed without it starts with the operator code.
 */
const toNationalDigits = (value: string): string => {
    const digits = value.replace(/\D/g, '')
    const hasCountryCode = value.trimStart().startsWith('+') || /^[78]/.test(digits)

    return (hasCountryCode ? digits.slice(1) : digits).slice(0, NATIONAL_NUMBER_LENGTH)
}

/** The phone as the field shows it: «+7 913 123 45 67», built up while typing; '' when nothing is typed. */
export function formatPhoneInput(value: string): string {
    if (!/\d/.test(value)) {
        return ''
    }

    let rest = toNationalDigits(value)
    const groups: string[] = []

    for (const size of DIGIT_GROUPS) {
        if (!rest) {
            break
        }

        groups.push(rest.slice(0, size))
        rest = rest.slice(size)
    }

    return ['+7', ...groups].join(' ')
}

/** The phone in the API format «89131234567»; null until all 10 digits after +7 are typed. */
export function toApiPhone(value: string): string | null {
    const national = toNationalDigits(value)

    return national.length === NATIONAL_NUMBER_LENGTH ? `8${national}` : null
}
