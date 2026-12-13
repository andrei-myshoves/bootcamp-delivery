const NATIONAL_NUMBER_LENGTH = 10
const DIGIT_GROUPS = [3, 3, 2, 2]

const toNationalDigits = (value: string): string => {
    const digits = value.replace(/\D/g, '')
    const hasCountryCode = value.trimStart().startsWith('+') || /^[78]/.test(digits)

    return (hasCountryCode ? digits.slice(1) : digits).slice(0, NATIONAL_NUMBER_LENGTH)
}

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

export function toApiPhone(value: string): string | null {
    const national = toNationalDigits(value)

    return national.length === NATIONAL_NUMBER_LENGTH ? `8${national}` : null
}
