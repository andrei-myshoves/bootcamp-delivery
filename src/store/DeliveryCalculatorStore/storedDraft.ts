import {
    type AddressData,
    type DeliveryOption,
    type DeliveryPoint,
    isPayer,
    type PlacedOrder,
    type RecipientData,
} from '@/store/DeliveryCalculatorStore'

/**
 * Reading what the store saved in localStorage. The storage can hold anything (an older app version, a manual edit,
 * another tab), so every value is parsed and checked before the store uses it; a value that fails is treated as absent.
 */

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isString = (value: unknown): value is string => typeof value === 'string'

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/** The parsed JSON saved under `key`; null when nothing is saved or the JSON is broken. */
export function readStoredJson(key: string): unknown {
    const saved = localStorage.getItem(key)

    if (saved === null) {
        return null
    }

    try {
        return JSON.parse(saved)
    } catch (error) {
        // Only a broken value is expected here; anything else is a real failure and must surface.
        if (error instanceof SyntaxError) {
            return null
        }

        throw error
    }
}

/** A text field of a saved form: kept when it is a string, otherwise empty so the step asks for it again. */
const textField = (record: UnknownRecord, field: string): string => {
    const value = record[field]

    return isString(value) ? value : ''
}

/** A saved «Получатель» / «Отправитель» form; fields of a wrong type are left empty. Null for a non-object. */
export function toRecipientData(value: unknown): RecipientData | null {
    if (!isRecord(value)) {
        return null
    }

    return {
        lastName: textField(value, 'lastName'),
        firstName: textField(value, 'firstName'),
        middleName: textField(value, 'middleName'),
        phone: textField(value, 'phone'),
    }
}

/** A saved address form; fields of a wrong type are left empty. Null for a non-object. */
export function toAddressData(value: unknown): AddressData | null {
    if (!isRecord(value)) {
        return null
    }

    return {
        street: textField(value, 'street'),
        house: textField(value, 'house'),
        apartment: textField(value, 'apartment'),
        courierNote: textField(value, 'courierNote'),
    }
}

const isRecipientData = (value: unknown): value is RecipientData =>
    isRecord(value) && [value.lastName, value.firstName, value.middleName, value.phone].every(isString)

const isAddressData = (value: unknown): value is AddressData =>
    isRecord(value) && [value.street, value.house, value.apartment, value.courierNote].every(isString)

export const isDeliveryPoint = (value: unknown): value is DeliveryPoint =>
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isNumber(value.latitude) &&
    isNumber(value.longitude)

export const isDeliveryOption = (value: unknown): value is DeliveryOption =>
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.type) &&
    isNumber(value.price) &&
    isNumber(value.days)

/** Saved tariffs; null unless every item is a tariff. */
export const toDeliveryOptions = (value: unknown): DeliveryOption[] | null =>
    Array.isArray(value) && value.every(isDeliveryOption) ? value : null

export const isPlacedOrder = (value: unknown): value is PlacedOrder =>
    isRecord(value) &&
    isString(value.id) &&
    isNumber(value.price) &&
    isString(value.deliveryOptionName) &&
    isString(value.fromCityName) &&
    isString(value.toCityName) &&
    isRecipientData(value.recipient) &&
    isRecipientData(value.sender) &&
    isAddressData(value.pickupAddress) &&
    isAddressData(value.deliveryAddress) &&
    isPayer(value.payer)
