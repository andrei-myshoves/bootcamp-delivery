import type { IntlShape } from 'react-intl'

import type { AddressErrors, FieldError, PersonErrors } from '@/shared/lib/checkout-validation'
import type { AddressData, Payer, RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import type { MessageId } from '@/app/i18n'

export const CHECKOUT_TOTAL_STEPS = 7

/** i18n keys of the checkout breadcrumbs, in step order (step 1 = delivery type). */
export const CHECKOUT_BREADCRUMB_KEYS = [
    'deliveryOption.type',
    'person.recipient',
    'person.sender',
    'address.pickup',
    'address.delivery',
    'order.payment',
    'order.review',
] as const

export const PAYER_LABEL_KEYS: Record<Payer, MessageId> = {
    receiver: 'person.recipient',
    sender: 'person.sender',
}

/** i18n key of every error a field can have: `KEYS[field][error]`. */
type ErrorKeys<Errors> = { [Field in keyof Errors]: Record<NonNullable<Errors[Field]> & FieldError, MessageId> }

/** i18n keys of the person field errors, shared by «Получатель» and «Отправитель». */
const PERSON_ERROR_KEYS: ErrorKeys<PersonErrors> = {
    lastName: { required: 'person.fillLastName', invalid: 'person.invalidName' },
    firstName: { required: 'person.fillFirstName', invalid: 'person.invalidName' },
    middleName: { invalid: 'person.invalidName' },
    phone: { required: 'person.fillPhone', invalid: 'person.invalidPhone' },
}

/** i18n keys of the address field errors, shared by «Откуда забрать» and «Куда доставить». */
const ADDRESS_ERROR_KEYS: ErrorKeys<AddressErrors> = {
    street: { required: 'address.fillStreet' },
    house: { required: 'address.fillHouse', invalid: 'address.invalidHouse' },
    apartment: { required: 'address.fillApartment', invalid: 'address.invalidApartment' },
}

export function getAddressErrorMessages(
    errors: Partial<AddressErrors>,
    formatMessage: IntlShape['formatMessage']
): Partial<Record<keyof AddressData, string>> {
    const { street, house, apartment } = errors

    return {
        ...(street && { street: formatMessage({ id: ADDRESS_ERROR_KEYS.street[street] }) }),
        ...(house && { house: formatMessage({ id: ADDRESS_ERROR_KEYS.house[house] }) }),
        ...(apartment && { apartment: formatMessage({ id: ADDRESS_ERROR_KEYS.apartment[apartment] }) }),
    }
}

export function getPersonErrorMessages(
    errors: Partial<PersonErrors>,
    formatMessage: IntlShape['formatMessage']
): Partial<Record<keyof RecipientData, string>> {
    const { lastName, firstName, middleName, phone } = errors

    return {
        ...(lastName && { lastName: formatMessage({ id: PERSON_ERROR_KEYS.lastName[lastName] }) }),
        ...(firstName && { firstName: formatMessage({ id: PERSON_ERROR_KEYS.firstName[firstName] }) }),
        ...(middleName && { middleName: formatMessage({ id: PERSON_ERROR_KEYS.middleName[middleName] }) }),
        ...(phone && { phone: formatMessage({ id: PERSON_ERROR_KEYS.phone[phone] }) }),
    }
}
