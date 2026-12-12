import { makeAutoObservable, runInAction } from 'mobx'
import { createDeliveryOrder } from '@/shared/api/ky/entities/delivery-order.api'
import { apiClientV1 } from '@/shared/api/ky/instance'

import { createOrderDto } from './DeliveryCalculatorStore/createOrderDto'
import {
    isDeliveryOption,
    isDeliveryPoint,
    isPlacedOrder,
    readStoredJson,
    toAddressData,
    toDeliveryOptions,
    toRecipientData,
} from './DeliveryCalculatorStore/storedDraft'
import {
    getBackendReason,
    type OrderSubmitError,
    type RequestError,
    toRequestError,
} from './DeliveryCalculatorStore/requestError'

export interface DeliveryPoint {
    id: string
    name: string
    latitude: number
    longitude: number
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

const DEFAULT_PAYER: Payer = 'receiver'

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

const EMPTY_PERSON: RecipientData = {
    firstName: '',
    middleName: '',
    lastName: '',
    phone: '',
}

const EMPTY_ADDRESS: AddressData = {
    street: '',
    house: '',
    apartment: '',
    courierNote: '',
}

const DEFAULT_FROM_CITY: DeliveryPoint = {
    id: '1',
    name: 'Москва',
    latitude: 0,
    longitude: 0,
}

const DELIVERY_OPTIONS_LS_KEY = 'deliveryOptions'
const SELECTED_DELIVERY_OPTION_LS_KEY = 'selectedDeliveryOption'
const RECIPIENT_LS_KEY = 'recipient'
const SENDER_LS_KEY = 'sender'
const PICKUP_ADDRESS_LS_KEY = 'pickupAddress'
const DELIVERY_ADDRESS_LS_KEY = 'deliveryAddress'
const LEAVE_AT_DOOR_LS_KEY = 'leaveAtDoor'
const PAYER_LS_KEY = 'payer'
const FROM_CITY_LS_KEY = 'fromCity'
const TO_CITY_LS_KEY = 'toCity'
const CALCULATED_PACKAGE_ID_LS_KEY = 'calculatedPackageId'
const LAST_ORDER_LS_KEY = 'lastOrder'

/** Checkout keys removed once an order is created; the cities chosen in the calculator are kept. */
const ORDER_DRAFT_LS_KEYS = [
    DELIVERY_OPTIONS_LS_KEY,
    SELECTED_DELIVERY_OPTION_LS_KEY,
    CALCULATED_PACKAGE_ID_LS_KEY,
    RECIPIENT_LS_KEY,
    SENDER_LS_KEY,
    PICKUP_ADDRESS_LS_KEY,
    DELIVERY_ADDRESS_LS_KEY,
    LEAVE_AT_DOOR_LS_KEY,
    PAYER_LS_KEY,
]

const DEFAULT_TO_CITY: DeliveryPoint = {
    id: '2',
    name: 'Санкт-Петербург',
    latitude: 0,
    longitude: 0,
}

export class DeliveryCalculatorStore {
    fromCity = DEFAULT_FROM_CITY
    toCity = DEFAULT_TO_CITY

    cities: DeliveryPoint[] = []
    packageTypes: PackageType[] = []
    packageType: PackageType | null = null
    selectedDeliveryOption: DeliveryOption | null = null
    deliveryOptions: DeliveryOption[] = toDeliveryOptions(readStoredJson(DELIVERY_OPTIONS_LS_KEY)) ?? []
    /**
     * Id of the package the current tariffs were calculated for: the order's `packageId`.
     * After a reload it also brings back the calculator's package once the package types are loaded.
     */
    calculatedPackageId: string | null = localStorage.getItem(CALCULATED_PACKAGE_ID_LS_KEY)
    isCalculating = false
    /**
     * Number of the current calculation. It changes whenever the tariffs stop matching the inputs (a new calculation
     * or a changed city or package), so a response that arrives after such a change is recognised and ignored.
     */
    private calculationVersion = 0
    /** Why the last calculation failed; null while none failed or after the inputs changed. */
    calculationError: RequestError | null = null
    recipient: RecipientData = EMPTY_PERSON
    sender: RecipientData = EMPTY_PERSON
    pickupAddress: AddressData = EMPTY_ADDRESS
    deliveryAddress: AddressData = EMPTY_ADDRESS

    leaveAtDoor = false

    payer: Payer = DEFAULT_PAYER

    isSubmittingOrder = false
    orderSubmitError: OrderSubmitError | null = null
    lastOrder: PlacedOrder | null = null

    constructor() {
        makeAutoObservable(this)

        // Every saved value is checked before use (see storedDraft): a broken or foreign one is treated as absent.
        const savedFromCity = readStoredJson(FROM_CITY_LS_KEY)
        const savedToCity = readStoredJson(TO_CITY_LS_KEY)

        if (isDeliveryPoint(savedFromCity)) {
            this.fromCity = savedFromCity
        }

        if (isDeliveryPoint(savedToCity)) {
            this.toCity = savedToCity
        }

        const savedLastOrder = readStoredJson(LAST_ORDER_LS_KEY)

        if (isPlacedOrder(savedLastOrder)) {
            this.lastOrder = savedLastOrder
        }

        const savedOption = readStoredJson(SELECTED_DELIVERY_OPTION_LS_KEY)

        // A chosen tariff is restored only together with the tariffs it was chosen from.
        if (isDeliveryOption(savedOption) && this.deliveryOptions.some(option => option.id === savedOption.id)) {
            this.selectedDeliveryOption = savedOption
        }

        // The tariffs were calculated for the saved route: when a saved city cannot be read, they no longer match it.
        const isRouteUnreadable =
            (localStorage.getItem(FROM_CITY_LS_KEY) !== null && !isDeliveryPoint(savedFromCity)) ||
            (localStorage.getItem(TO_CITY_LS_KEY) !== null && !isDeliveryPoint(savedToCity))

        if (isRouteUnreadable) {
            this.resetCalculation()
        }

        this.recipient = toRecipientData(readStoredJson(RECIPIENT_LS_KEY)) ?? EMPTY_PERSON
        this.sender = toRecipientData(readStoredJson(SENDER_LS_KEY)) ?? EMPTY_PERSON
        this.pickupAddress = toAddressData(readStoredJson(PICKUP_ADDRESS_LS_KEY)) ?? EMPTY_ADDRESS
        this.deliveryAddress = toAddressData(readStoredJson(DELIVERY_ADDRESS_LS_KEY)) ?? EMPTY_ADDRESS

        const savedLeaveAtDoor = readStoredJson(LEAVE_AT_DOOR_LS_KEY)

        if (typeof savedLeaveAtDoor === 'boolean') {
            this.leaveAtDoor = savedLeaveAtDoor
        }

        const savedPayer = localStorage.getItem(PAYER_LS_KEY)

        if (isPayer(savedPayer)) {
            this.payer = savedPayer
        }
    }

    private preparePopularCities(names: string[]): DeliveryPoint[] {
        const nameSet = new Set(names)

        return this.cities.filter(city => nameSet.has(city.name))
    }

    get fromPopularCities() {
        return this.preparePopularCities(['Санкт-Петербург', 'Новосибирск', 'Томск'])
    }

    get toPopularCities() {
        return this.preparePopularCities(['Новосибирск', 'Томск', 'Москва'])
    }

    get visiblePackages() {
        return this.packageTypes.filter(packageType => packageType.id !== 'bag' && packageType.id !== 'pallet')
    }

    selectFromCity = (city: DeliveryPoint) => {
        if (city.id !== this.fromCity.id) {
            this.resetCalculation()
        }

        this.fromCity = city
        localStorage.setItem(FROM_CITY_LS_KEY, JSON.stringify(city))
    }

    selectToCity = (city: DeliveryPoint) => {
        if (city.id !== this.toCity.id) {
            this.resetCalculation()
        }

        this.toCity = city
        localStorage.setItem(TO_CITY_LS_KEY, JSON.stringify(city))
    }

    selectPackageType = (packageType: PackageType) => {
        if (packageType.id !== this.packageType?.id) {
            this.resetCalculation()
        }

        this.packageType = packageType
    }

    setRecipient = (data: RecipientData) => {
        this.recipient = data
        localStorage.setItem(RECIPIENT_LS_KEY, JSON.stringify(data))
    }

    setSender = (data: RecipientData) => {
        this.sender = data
        localStorage.setItem(SENDER_LS_KEY, JSON.stringify(data))
    }

    /**
     * Chooses a tariff of the current calculation. A tariff that is not among `deliveryOptions` (the list was
     * recalculated or reset meanwhile) is refused: the previous choice stays and false is returned.
     */
    setSelectedDeliveryOption = (option: DeliveryOption): boolean => {
        const currentOption = this.deliveryOptions.find(({ id }) => id === option.id)

        if (!currentOption) {
            return false
        }

        this.selectedDeliveryOption = currentOption
        localStorage.setItem(SELECTED_DELIVERY_OPTION_LS_KEY, JSON.stringify(currentOption))

        return true
    }
    setPickupAddress = (data: AddressData) => {
        this.pickupAddress = data
        localStorage.setItem(PICKUP_ADDRESS_LS_KEY, JSON.stringify(data))
    }
    setDeliveryAddress = (data: AddressData) => {
        this.deliveryAddress = data
        localStorage.setItem(DELIVERY_ADDRESS_LS_KEY, JSON.stringify(data))
    }

    setLeaveAtDoor = (value: boolean) => {
        this.leaveAtDoor = value
        localStorage.setItem(LEAVE_AT_DOOR_LS_KEY, JSON.stringify(value))
    }

    setPayer = (value: Payer) => {
        this.payer = value
        localStorage.setItem(PAYER_LS_KEY, value)
    }

    /**
     * Calculates the tariffs for the selected route and package. Returns true only when this call produced them,
     * so the caller moves on after a successful calculation and never on tariffs left from an earlier one.
     * Without a package, or while a calculation is in flight, nothing is sent and the result is false.
     */
    calculateDelivery = async (): Promise<boolean> => {
        if (!this.packageType || this.isCalculating) {
            return false
        }

        const packageId = this.packageType.id

        this.resetCalculation()
        this.isCalculating = true

        const version = this.calculationVersion
        // The inputs changed while the request was in flight: its result belongs to the old route or package.
        const isOutdated = () => version !== this.calculationVersion

        const request: DeliveryCalculationRequest = {
            package: {
                length: Number(this.packageType.length),
                width: Number(this.packageType.width),
                height: Number(this.packageType.height),
                weight: Number(this.packageType.weight),
            },
            senderPoint: {
                latitude: this.fromCity.latitude,
                longitude: this.fromCity.longitude,
            },
            receiverPoint: {
                latitude: this.toCity.latitude,
                longitude: this.toCity.longitude,
            },
        }

        try {
            const response = await apiClientV1
                .post('delivery/calc', {
                    json: request,
                })
                .json<DeliveryCalculationResponse>()

            if (isOutdated()) {
                return false
            }

            if (!response.success) {
                runInAction(() => {
                    this.calculationError = { kind: 'rejected', reason: getBackendReason(response) }
                })

                return false
            }

            if (!Array.isArray(response.options)) {
                runInAction(() => {
                    this.calculationError = { kind: 'server' }
                })

                return false
            }

            runInAction(() => {
                this.deliveryOptions = response.options
                this.calculatedPackageId = packageId
                localStorage.setItem(DELIVERY_OPTIONS_LS_KEY, JSON.stringify(response.options))
                localStorage.setItem(CALCULATED_PACKAGE_ID_LS_KEY, packageId)
            })

            return true
        } catch (error) {
            if (isOutdated()) {
                return false
            }

            runInAction(() => {
                this.calculationError = toRequestError(error)
            })

            return false
        } finally {
            runInAction(() => {
                this.isCalculating = false
            })
        }
    }

    /**
     * Sends the draft as a delivery order. Returns the created order, or null when it was not created
     * (the reason is in `orderSubmitError`). A call while a request is in flight is ignored, so a double
     * click cannot create two orders. The draft is cleared only after the backend confirms the order.
     */
    submitOrder = async (): Promise<PlacedOrder | null> => {
        if (this.isSubmittingOrder) {
            return null
        }

        const { selectedDeliveryOption } = this
        const dtoResult = createOrderDto({
            packageId: this.calculatedPackageId,
            optionType: selectedDeliveryOption?.type ?? null,
            senderPointId: this.fromCity.id,
            receiverPointId: this.toCity.id,
            sender: this.sender,
            receiver: this.recipient,
            senderAddress: this.pickupAddress,
            receiverAddress: this.deliveryAddress,
            isNonContact: this.leaveAtDoor,
            payer: this.payer,
        })

        if (!dtoResult.ok || !selectedDeliveryOption) {
            this.orderSubmitError = {
                kind: 'missingData',
                fields: dtoResult.ok ? ['deliveryOption'] : dtoResult.missingFields,
            }

            return null
        }

        // Taken before the request: the success screen shows exactly what was sent.
        const orderSummary: Omit<PlacedOrder, 'id'> = {
            price: selectedDeliveryOption.price,
            deliveryOptionName: selectedDeliveryOption.name,
            fromCityName: this.fromCity.name,
            toCityName: this.toCity.name,
            recipient: this.recipient,
            sender: this.sender,
            pickupAddress: this.pickupAddress,
            deliveryAddress: this.deliveryAddress,
            payer: this.payer,
        }

        this.isSubmittingOrder = true
        this.orderSubmitError = null

        try {
            const response = await createDeliveryOrder(dtoResult.dto)
            const orderId = response.order?._id

            if (!response.success) {
                runInAction(() => {
                    this.orderSubmitError = { kind: 'rejected', reason: response.reason ?? null }
                })

                return null
            }

            if (typeof orderId !== 'string' || !orderId) {
                runInAction(() => {
                    this.orderSubmitError = { kind: 'server' }
                })

                return null
            }

            const placedOrder: PlacedOrder = { id: orderId, ...orderSummary }

            runInAction(() => {
                this.lastOrder = placedOrder
                localStorage.setItem(LAST_ORDER_LS_KEY, JSON.stringify(placedOrder))
                this.clearOrderDraft()
            })

            return placedOrder
        } catch (error) {
            runInAction(() => {
                this.orderSubmitError = toRequestError(error)
            })

            return null
        } finally {
            runInAction(() => {
                this.isSubmittingOrder = false
            })
        }
    }

    resetOrderSubmitError = () => {
        this.orderSubmitError = null
    }

    resetCalculationError = () => {
        this.calculationError = null
    }

    /**
     * Drops the tariffs, the chosen tariff and the calculation error: they described a calculation for other inputs.
     * A response still in flight becomes outdated and is ignored.
     */
    private resetCalculation() {
        this.calculationVersion += 1
        this.deliveryOptions = []
        this.selectedDeliveryOption = null
        this.calculatedPackageId = null
        this.calculationError = null
        localStorage.removeItem(DELIVERY_OPTIONS_LS_KEY)
        localStorage.removeItem(SELECTED_DELIVERY_OPTION_LS_KEY)
        localStorage.removeItem(CALCULATED_PACKAGE_ID_LS_KEY)
    }

    /** Starts the next order from scratch: removes the checkout data, keeps the cities. */
    private clearOrderDraft() {
        this.resetCalculation()
        this.recipient = EMPTY_PERSON
        this.sender = EMPTY_PERSON
        this.pickupAddress = EMPTY_ADDRESS
        this.deliveryAddress = EMPTY_ADDRESS
        this.leaveAtDoor = false
        this.payer = DEFAULT_PAYER

        for (const key of ORDER_DRAFT_LS_KEYS) {
            localStorage.removeItem(key)
        }
    }

    fetchCities = async () => {
        const response = await apiClientV1.get('delivery/points').json<DeliveryPointsResponse>()

        runInAction(() => {
            this.cities = response.points
        })
    }

    fetchPackageTypes = async () => {
        const response = await apiClientV1.get('delivery/package/types').json<PackageTypesResponse>()

        runInAction(() => {
            this.packageTypes = response.packages

            // After a reload the cities and tariffs are restored from localStorage: show the package they were
            // calculated for too, instead of «Выберите размер» next to a calculation that has one.
            if (!this.packageType && this.calculatedPackageId) {
                this.packageType = response.packages.find(({ id }) => id === this.calculatedPackageId) ?? null
            }
        })
    }
}
