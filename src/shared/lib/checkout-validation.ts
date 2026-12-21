import type { ProfileFields } from '@/shared/api/ky/entities/auth.api'
import type { AddressData, RecipientData } from '@/store/DeliveryCalculatorStore/types'

/** Why a field value is not accepted: it is empty though required, or it breaks the field's format. */
export type FieldError = 'required' | 'invalid'

/** Error of each person field, null when the field is fine. The middle name is optional, so it can only be invalid. */
export interface PersonErrors {
    lastName: FieldError | null
    firstName: FieldError | null
    middleName: 'invalid' | null
    phone: FieldError | null
}

/** Error of each checked address field, null when it is fine. The street is free text; the courier note is not checked. */
export interface AddressErrors {
    street: 'required' | null
    house: FieldError | null
    apartment: FieldError | null
}

/**
 * Words joined by single spaces or hyphens, all in one alphabet: Cyrillic with Ё («Иванов-Петров») or Latin
 * («Jean-Pierre»). Mixing them in one field («Ивaнов» with a Latin «a», «Иван-Petrov») is rejected.
 */
const CYRILLIC_NAME_PATTERN = /^[А-ЯЁа-яё]+(?:[ -][А-ЯЁа-яё]+)*$/
const LATIN_NAME_PATTERN = /^[A-Za-z]+(?:[ -][A-Za-z]+)*$/

/** Russian number: +7 and 10 digits; spaces, brackets and hyphens of the typed format are ignored. */
const PHONE_PATTERN = /^\+7\d{10}$/
const PHONE_FORMATTING_PATTERN = /[\s()-]/g

/** Starts with a digit, then letters, digits, spaces, «/» or «-», ends with a letter or digit: «12», «12А», «5/2». */
const HOUSE_PATTERN = /^\d(?:[\dA-Za-zА-ЯЁа-яё /-]*[\dA-Za-zА-ЯЁа-яё])?$/

/** Exponential notation such as «1e5», «2E3» or «1e-5», which the house pattern alone would let through. */
const EXPONENT_PATTERN = /^\d+[eE][+-]?\d+$/

const APARTMENT_PATTERN = /^\d+$/

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// NFC joins a letter typed or pasted as a base letter plus a combining mark («и» + U+0306 → «й», «е» + U+0308 → «ё»);
// only the check sees the normalised form, the value itself is kept as entered.
const isName = (value: string) => {
    const composed = value.normalize('NFC')

    return CYRILLIC_NAME_PATTERN.test(composed) || LATIN_NAME_PATTERN.test(composed)
}
const isPhone = (value: string) => PHONE_PATTERN.test(value.replace(PHONE_FORMATTING_PATTERN, ''))
const isHouse = (value: string) => HOUSE_PATTERN.test(value) && !EXPONENT_PATTERN.test(value)
const isApartment = (value: string) => APARTMENT_PATTERN.test(value)
const isEmail = (value: string) => EMAIL_PATTERN.test(value)
const isBlank = (value: string) => value.trim().length === 0

/** A required value: blank is `required`, a value breaking the format is `invalid`. */
const checkRequired = (value: string, isValid: (trimmed: string) => boolean): FieldError | null => {
    if (isBlank(value)) {
        return 'required'
    }

    return isValid(value.trim()) ? null : 'invalid'
}

/** An optional value: blank is fine, a value breaking the format is `invalid`. */
const checkOptional = (value: string, isValid: (trimmed: string) => boolean): 'invalid' | null =>
    isBlank(value) || isValid(value.trim()) ? null : 'invalid'

const hasNoErrors = (errors: PersonErrors | AddressErrors | ProfileErrors): boolean =>
    Object.values(errors).every(error => error === null)

/** Errors of the «Получатель» / «Отправитель» forms; the middle name is optional. */
export const getPersonErrors = (person: RecipientData): PersonErrors => ({
    lastName: checkRequired(person.lastName, isName),
    firstName: checkRequired(person.firstName, isName),
    middleName: checkOptional(person.middleName, isName),
    phone: checkRequired(person.phone, isPhone),
})

/** Errors of the «Откуда забрать» / «Куда доставить» forms; the courier note is not checked. */
export const getAddressErrors = (address: AddressData): AddressErrors => ({
    street: isBlank(address.street) ? 'required' : null,
    house: checkRequired(address.house, isHouse),
    apartment: checkRequired(address.apartment, isApartment),
})

export type ProfileErrors = Record<'lastname' | 'firstname' | 'middlename' | 'email', 'invalid' | null>

export const getProfileErrors = (profile: ProfileFields): ProfileErrors => ({
    lastname: checkOptional(profile.lastname, isName),
    firstname: checkOptional(profile.firstname, isName),
    middlename: checkOptional(profile.middlename, isName),
    email: checkOptional(profile.email, isEmail),
})

export const isProfileValid = (profile: ProfileFields): boolean => hasNoErrors(getProfileErrors(profile))

export const isPersonValid = (person: RecipientData): boolean => hasNoErrors(getPersonErrors(person))

export const isAddressValid = (address: AddressData): boolean => hasNoErrors(getAddressErrors(address))

/** Keeps only the characters a phone is typed with: digits, «+», brackets, spaces and hyphens. */
export const toPhoneInput = (value: string): string => value.replace(/[^\d+() -]/g, '')

/** Keeps only digits: an apartment number is typed as text, so leading zeros stay and no exponent appears. */
export const toApartmentInput = (value: string): string => value.replace(/\D/g, '')
