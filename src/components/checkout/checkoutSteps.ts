import type { TFunction } from 'i18next'

import type { AddressErrors, FieldError, PersonErrors } from '@/shared/lib/checkout-validation'
import type { AddressData, Payer, RecipientData } from '@/store/DeliveryCalculatorStore'

export const CHECKOUT_TOTAL_STEPS = 7

/** i18n keys of the checkout breadcrumbs, in step order (step 1 = delivery type). */
export const CHECKOUT_BREADCRUMB_KEYS = [
    'recipient.breadcrumbDeliveryType',
    'recipient.breadcrumbRecipient',
    'sender.breadcrumbSender',
    'pickupAddress.breadcrumbPickup',
    'deliveryAddress.breadcrumbDelivery',
    'deliveryPayment.breadcrumb',
    'orderReview.breadcrumb',
] as const

/** i18n keys of the payer labels. */
export const PAYER_LABEL_KEYS: Record<Payer, string> = {
    receiver: 'deliveryPayment.payerReceiver',
    sender: 'deliveryPayment.payerSender',
}

/** i18n key of every error a field can have: `KEYS[field][error]`. */
type ErrorKeys<Errors> = { [Field in keyof Errors]: Record<NonNullable<Errors[Field]> & FieldError, string> }

/** i18n keys of the «Получатель» / «Отправитель» field errors. */
const PERSON_ERROR_KEYS: ErrorKeys<PersonErrors> = {
    lastName: { required: 'recipient.fillLastName', invalid: 'recipient.invalidName' },
    firstName: { required: 'recipient.fillFirstName', invalid: 'recipient.invalidName' },
    middleName: { invalid: 'recipient.invalidName' },
    phone: { required: 'recipient.fillPhone', invalid: 'recipient.invalidPhone' },
}

/** i18n keys of the address field errors, shared by «Откуда забрать» and «Куда доставить». */
const ADDRESS_ERROR_KEYS: ErrorKeys<AddressErrors> = {
    street: { required: 'pickupAddress.fillStreet' },
    house: { required: 'pickupAddress.fillHouse', invalid: 'pickupAddress.invalidHouse' },
    apartment: { required: 'pickupAddress.fillApartment', invalid: 'pickupAddress.invalidApartment' },
}

/** Texts of the address errors by field, shown under the inputs of «Откуда забрать» and «Куда доставить». */
export function getAddressErrorMessages(
    errors: Partial<AddressErrors>,
    t: TFunction
): Partial<Record<keyof AddressData, string>> {
    const { street, house, apartment } = errors

    return {
        ...(street && { street: t(ADDRESS_ERROR_KEYS.street[street]) }),
        ...(house && { house: t(ADDRESS_ERROR_KEYS.house[house]) }),
        ...(apartment && { apartment: t(ADDRESS_ERROR_KEYS.apartment[apartment]) }),
    }
}

/** Texts of the person errors by field, shown under the inputs of «Получатель» and «Отправитель». */
export function getPersonErrorMessages(
    errors: Partial<PersonErrors>,
    t: TFunction
): Partial<Record<keyof RecipientData, string>> {
    const { lastName, firstName, middleName, phone } = errors

    return {
        ...(lastName && { lastName: t(PERSON_ERROR_KEYS.lastName[lastName]) }),
        ...(firstName && { firstName: t(PERSON_ERROR_KEYS.firstName[firstName]) }),
        ...(middleName && { middleName: t(PERSON_ERROR_KEYS.middleName[middleName]) }),
        ...(phone && { phone: t(PERSON_ERROR_KEYS.phone[phone]) }),
    }
}
