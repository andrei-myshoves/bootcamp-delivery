import {
    type AddressData,
    type DeliveryOption,
    type DeliveryPoint,
    isPayer,
    type Payer,
    type PlacedOrder,
    type RecipientData,
} from './types'

/**
 * Reading what the store saved in localStorage. The storage can hold anything (an older app version, a manual edit,
 * another tab), so every value is parsed and checked before the store uses it; a value that fails is treated as absent.
 */

const DRAFT_KEYS = [
    'fromCity',
    'toCity',
    'deliveryOptions',
    'selectedDeliveryOption',
    'calculatedPackageId',
    'recipient',
    'sender',
    'pickupAddress',
    'deliveryAddress',
    'leaveAtDoor',
    'payer',
    'lastOrder',
] as const

type DraftKey = (typeof DRAFT_KEYS)[number]

type StoredValues = Record<DraftKey, string | null>

interface StoredDraft {
    fromCity: DeliveryPoint | null
    toCity: DeliveryPoint | null
    deliveryOptions: DeliveryOption[]
    selectedDeliveryOption: DeliveryOption | null
    calculatedPackageId: string | null
    recipient: RecipientData | null
    sender: RecipientData | null
    pickupAddress: AddressData | null
    deliveryAddress: AddressData | null
    leaveAtDoor: boolean
    payer: Payer | null
    lastOrder: PlacedOrder | null
}

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isString = (value: unknown): value is string => typeof value === 'string'

const isFilledString = (value: unknown): value is string => isString(value) && value !== ''

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export const getBrowserStorage = (): Storage | null => {
    try {
        return window.localStorage
    } catch {
        return null
    }
}

const readItem = (storage: Storage, key: DraftKey): string | null => {
    try {
        return storage.getItem(key)
    } catch {
        return null
    }
}

const removeItem = (storage: Storage, key: DraftKey) => {
    try {
        storage.removeItem(key)
    } catch {
        return
    }
}

const writeItem = (storage: Storage, key: DraftKey, value: string) => {
    try {
        storage.setItem(key, value)
    } catch {
        removeItem(storage, key)
    }
}

const parseJson = (saved: string): unknown => {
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
function toAddressData(value: unknown): AddressData | null {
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

const isDeliveryPoint = (value: unknown): value is DeliveryPoint =>
    isRecord(value) &&
    isFilledString(value.id) &&
    isFilledString(value.name) &&
    isNumber(value.latitude) &&
    isNumber(value.longitude)

const isDeliveryOption = (value: unknown): value is DeliveryOption =>
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.type) &&
    isNumber(value.price) &&
    isNumber(value.days)

/** Saved tariffs; null unless every item is a tariff. */
const toDeliveryOptions = (value: unknown): DeliveryOption[] | null =>
    Array.isArray(value) && value.every(isDeliveryOption) ? value : null

const isPlacedOrder = (value: unknown): value is PlacedOrder =>
    isRecord(value) &&
    isFilledString(value.id) &&
    isNumber(value.price) &&
    isString(value.deliveryOptionName) &&
    isString(value.fromCityName) &&
    isString(value.toCityName) &&
    isRecipientData(value.recipient) &&
    isRecipientData(value.sender) &&
    isAddressData(value.pickupAddress) &&
    isAddressData(value.deliveryAddress) &&
    isPayer(value.payer)

const toBoolean = (value: unknown): boolean | null => (typeof value === 'boolean' ? value : null)

const toLastOrder = (value: unknown): PlacedOrder | null => (isPlacedOrder(value) ? value : null)

const toDeliveryPoint = (value: unknown): DeliveryPoint | null => (isDeliveryPoint(value) ? value : null)

export function readDraft(storage: Storage | null): StoredDraft {
    const removedKeys = new Set<DraftKey>()

    const forget = (...keys: DraftKey[]) => {
        for (const key of keys) {
            removedKeys.add(key)

            if (storage) {
                removeItem(storage, key)
            }
        }
    }

    const read = <Value>(key: DraftKey, toValue: (saved: string) => Value | null): Value | null => {
        const saved = storage && readItem(storage, key)

        if (saved === null) {
            return null
        }

        const value = toValue(saved)

        if (value === null) {
            forget(key)
        }

        return value
    }

    const readJson = <Value>(key: DraftKey, toValue: (parsed: unknown) => Value | null) =>
        read(key, saved => toValue(parseJson(saved)))

    const fromCity = readJson('fromCity', toDeliveryPoint)
    const toCity = readJson('toCity', toDeliveryPoint)
    const deliveryOptions = readJson('deliveryOptions', toDeliveryOptions)
    const calculatedPackageId = read('calculatedPackageId', saved => (saved === '' ? null : saved))
    const savedOption = readJson('selectedDeliveryOption', value => (isDeliveryOption(value) ? value : null))

    const isRouteBroken = removedKeys.has('fromCity') || removedKeys.has('toCity')
    const calculation =
        !isRouteBroken && deliveryOptions && deliveryOptions.length > 0 && calculatedPackageId
            ? { deliveryOptions, calculatedPackageId }
            : null
    const selectedDeliveryOption = calculation?.deliveryOptions.find(({ id }) => id === savedOption?.id) ?? null

    if (!calculation) {
        forget('deliveryOptions', 'calculatedPackageId', 'selectedDeliveryOption')
    } else if (!selectedDeliveryOption) {
        forget('selectedDeliveryOption')
    }

    return {
        fromCity,
        toCity,
        deliveryOptions: calculation?.deliveryOptions ?? [],
        selectedDeliveryOption,
        calculatedPackageId: calculation?.calculatedPackageId ?? null,
        recipient: readJson('recipient', toRecipientData),
        sender: readJson('sender', toRecipientData),
        pickupAddress: readJson('pickupAddress', toAddressData),
        deliveryAddress: readJson('deliveryAddress', toAddressData),
        leaveAtDoor: readJson('leaveAtDoor', toBoolean) ?? false,
        payer: read('payer', saved => (isPayer(saved) ? saved : null)),
        lastOrder: readJson('lastOrder', toLastOrder),
    }
}

interface DraftState {
    fromCity: DeliveryPoint
    toCity: DeliveryPoint
    deliveryOptions: DeliveryOption[]
    selectedDeliveryOption: DeliveryOption | null
    calculatedPackageId: string | null
    recipient: RecipientData
    sender: RecipientData
    pickupAddress: AddressData
    deliveryAddress: AddressData
    leaveAtDoor: boolean
    payer: Payer | null
    lastOrder: PlacedOrder | null
}

const toJson = (value: unknown): string => JSON.stringify(value)

const toFilledFormJson = (form: RecipientData | AddressData): string | null =>
    Object.values(form).some(field => field !== '') ? toJson(form) : null

export const toStoredValues = (state: DraftState): StoredValues => ({
    fromCity: toJson(state.fromCity),
    toCity: toJson(state.toCity),
    deliveryOptions: state.deliveryOptions.length > 0 ? toJson(state.deliveryOptions) : null,
    selectedDeliveryOption: state.selectedDeliveryOption && toJson(state.selectedDeliveryOption),
    calculatedPackageId: state.calculatedPackageId,
    recipient: toFilledFormJson(state.recipient),
    sender: toFilledFormJson(state.sender),
    pickupAddress: toFilledFormJson(state.pickupAddress),
    deliveryAddress: toFilledFormJson(state.deliveryAddress),
    leaveAtDoor: state.leaveAtDoor ? toJson(true) : null,
    payer: state.payer,
    lastOrder: state.lastOrder && toJson(state.lastOrder),
})

export function writeDraftChanges(storage: Storage | null, previous: StoredValues, next: StoredValues) {
    if (!storage) {
        return
    }

    for (const key of DRAFT_KEYS) {
        const value = next[key]

        if (value === previous[key]) {
            continue
        }

        if (value === null) {
            removeItem(storage, key)
        } else {
            writeItem(storage, key, value)
        }
    }
}
