interface PhoneRule {
    countryCode: string
    apiPrefix: string
    digitGroups: readonly number[]
}

const RUSSIAN_PHONE: PhoneRule = { countryCode: '7', apiPrefix: '8', digitGroups: [3, 3, 2, 2] }
const POLISH_PHONE: PhoneRule = { countryCode: '48', apiPrefix: '+48', digitGroups: [3, 3, 3] }

const nationalLength = (rule: PhoneRule): number => rule.digitGroups.reduce((sum, size) => sum + size, 0)

const startsWithPlus = (value: string): boolean => value.trimStart().startsWith('+')

const toDigits = (value: string): string => value.replace(/\D/g, '')

const isTypingPolishCode = (value: string): boolean => {
    const digits = toDigits(value)

    return startsWithPlus(value) && digits.length > 0 && POLISH_PHONE.countryCode.startsWith(digits)
}

const getRule = (value: string): PhoneRule => {
    const isPolish = startsWithPlus(value) && toDigits(value).startsWith(POLISH_PHONE.countryCode)

    return isPolish || isTypingPolishCode(value) ? POLISH_PHONE : RUSSIAN_PHONE
}

const toNationalDigits = (value: string, rule: PhoneRule): string => {
    const digits = toDigits(value)

    if (rule === POLISH_PHONE) {
        return digits.slice(POLISH_PHONE.countryCode.length, POLISH_PHONE.countryCode.length + nationalLength(rule))
    }

    const hasCountryCode = startsWithPlus(value) ? digits.startsWith(RUSSIAN_PHONE.countryCode) : /^[78]/.test(digits)

    return (hasCountryCode ? digits.slice(1) : digits).slice(0, nationalLength(rule))
}

export function getPhoneRule(value: string): { countryCode: string; length: number } {
    const rule = getRule(value)

    return { countryCode: rule.countryCode, length: nationalLength(rule) }
}

export function formatPhoneInput(value: string): string {
    const digits = toDigits(value)

    if (!digits) {
        return startsWithPlus(value) ? '+' : ''
    }

    if (isTypingPolishCode(value) && digits.length < POLISH_PHONE.countryCode.length) {
        return `+${digits}`
    }

    const rule = getRule(value)
    let rest = toNationalDigits(value, rule)
    const groups: string[] = []

    for (const size of rule.digitGroups) {
        if (!rest) {
            break
        }

        groups.push(rest.slice(0, size))
        rest = rest.slice(size)
    }

    return [`+${rule.countryCode}`, ...groups].join(' ')
}

export function toApiPhone(value: string): string | null {
    const rule = getRule(value)
    const national = toNationalDigits(value, rule)

    return national.length === nationalLength(rule) ? `${rule.apiPrefix}${national}` : null
}
