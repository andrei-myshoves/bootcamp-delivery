export interface DeliveryPoint {
    id: string
    name: string
    latitude: number
    longitude: number
}

export interface PopularCity {
    name: string
    city: DeliveryPoint | null
}

export interface DeliveryPointsResponse {
    success: boolean
    points: DeliveryPoint[]
}
export interface PackageType {
    id: string
    name: string
    length: string
    width: string
    weight: string
    height: string
}

export interface PackageTypesResponse {
    success: boolean
    reason: string
    packages: PackageType[]
}
export interface DeliveryCalculationRequest {
    package: {
        length: number
        width: number
        weight: number
        height: number
    }
    senderPoint: {
        latitude: number
        longitude: number
    }
    receiverPoint: {
        latitude: number
        longitude: number
    }
}

export interface DeliveryOption {
    id: string
    price: number
    days: number
    name: string
    type: string
}

export interface DeliveryCalculationResponse {
    success: boolean
    reason: string
    options: DeliveryOption[]
}

export interface RecipientData {
    firstName: string
    middleName: string
    lastName: string
    phone: string
}
export interface AddressData {
    street: string
    house: string
    apartment: string
    courierNote: string
}

/** Who pays for the delivery; values match the `payer` field of the delivery order API. */
export type Payer = 'receiver' | 'sender'

export const PAYERS: readonly Payer[] = ['receiver', 'sender']

export const isPayer = (value: unknown): value is Payer => PAYERS.includes(value as Payer)

/**
 * A created order, kept for the success screen after the draft is cleared.
 * Everything except the id is copied from the draft the order was created from.
 */
export interface PlacedOrder {
    id: string
    /** Price of the selected tariff in kopecks, as shown on the review step. */
    price: number
    deliveryOptionName: string
    fromCityName: string
    toCityName: string
    recipient: RecipientData
    sender: RecipientData
    pickupAddress: AddressData
    deliveryAddress: AddressData
    payer: Payer
}
