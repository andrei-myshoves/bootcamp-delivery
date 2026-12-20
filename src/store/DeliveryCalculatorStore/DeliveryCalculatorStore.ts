import { makeAutoObservable, reaction, runInAction } from 'mobx'
import { createDeliveryOrder } from '@/shared/api/ky/entities/delivery-order.api'
import { apiClientV1 } from '@/shared/api/ky/instance'

import { createOrderDto } from './createOrderDto'
import { getBrowserStorage, isDeliveryPoint, readDraft, toStoredValues, writeDraftChanges } from './storedDraft'
import {
    type CalculationError,
    getBackendReason,
    type OrderSubmitError,
    type ReferenceDataError,
    toRequestError,
} from './requestError'
import {
    type AddressData,
    type DeliveryCalculationRequest,
    type DeliveryCalculationResponse,
    type DeliveryOption,
    type DeliveryPoint,
    type DeliveryPointsResponse,
    type PackageType,
    type PackageTypesResponse,
    type Payer,
    type PlacedOrder,
    type RecipientData,
} from './types'

export type {
    DeliveryPoint,
    PopularCity,
    DeliveryPointsResponse,
    PackageType,
    PackageTypesResponse,
    DeliveryCalculationRequest,
    DeliveryOption,
    DeliveryCalculationResponse,
    RecipientData,
    AddressData,
    Payer,
    PlacedOrder,
} from './types'
export { isPayer, PAYERS } from './types'

const DEFAULT_PAYER: Payer = 'receiver'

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

const isSamePoint = (saved: DeliveryPoint | null, loaded: DeliveryPoint | null): boolean =>
    saved?.id === loaded?.id && saved?.latitude === loaded?.latitude && saved?.longitude === loaded?.longitude

export class DeliveryCalculatorStore {
    fromCity: DeliveryPoint | null = null
    toCity: DeliveryPoint | null = null

    cities: DeliveryPoint[] = []
    isLoadingCities = false
    citiesError: ReferenceDataError | null = null
    packageTypes: PackageType[] = []
    isLoadingPackageTypes = false
    packageTypesError: ReferenceDataError | null = null
    packageType: PackageType | null = null
    selectedDeliveryOption: DeliveryOption | null = null
    deliveryOptions: DeliveryOption[] = []
    /**
     * Id of the package the current tariffs were calculated for: the order's `packageId`.
     * After a reload it also brings back the calculator's package once the package types are loaded.
     */
    calculatedPackageId: string | null = null
    isCalculating = false
    /**
     * Number of the current calculation. It changes whenever the tariffs stop matching the inputs (a new calculation
     * or a changed city or package), so a response that arrives after such a change is recognised and ignored.
     */
    private calculationVersion = 0
    /** Why the last calculation failed; null while none failed or after the inputs changed. */
    calculationError: CalculationError | null = null
    recipient: RecipientData = EMPTY_PERSON
    sender: RecipientData = EMPTY_PERSON
    pickupAddress: AddressData = EMPTY_ADDRESS
    deliveryAddress: AddressData = EMPTY_ADDRESS

    leaveAtDoor = false

    payer: Payer = DEFAULT_PAYER

    isSubmittingOrder = false
    orderSubmitError: OrderSubmitError | null = null
    lastOrder: PlacedOrder | null = null

    private readonly storage: Storage | null

    constructor(storage: Storage | null = getBrowserStorage()) {
        this.storage = storage

        const draft = readDraft(storage)

        this.fromCity = draft.fromCity
        this.toCity = draft.toCity
        this.deliveryOptions = draft.deliveryOptions
        this.selectedDeliveryOption = draft.selectedDeliveryOption
        this.calculatedPackageId = draft.calculatedPackageId
        this.recipient = draft.recipient ?? EMPTY_PERSON
        this.sender = draft.sender ?? EMPTY_PERSON
        this.pickupAddress = draft.pickupAddress ?? EMPTY_ADDRESS
        this.deliveryAddress = draft.deliveryAddress ?? EMPTY_ADDRESS
        this.leaveAtDoor = draft.leaveAtDoor
        this.payer = draft.payer ?? DEFAULT_PAYER
        this.lastOrder = draft.lastOrder

        makeAutoObservable<this, 'storage'>(this, { storage: false })

        reaction(
            () =>
                toStoredValues({
                    fromCity: this.fromCity,
                    toCity: this.toCity,
                    deliveryOptions: this.deliveryOptions,
                    selectedDeliveryOption: this.selectedDeliveryOption,
                    calculatedPackageId: this.calculatedPackageId,
                    recipient: this.recipient,
                    sender: this.sender,
                    pickupAddress: this.pickupAddress,
                    deliveryAddress: this.deliveryAddress,
                    leaveAtDoor: this.leaveAtDoor,
                    payer: this.payer === DEFAULT_PAYER ? null : this.payer,
                    lastOrder: this.lastOrder,
                }),
            (next, previous) => writeDraftChanges(this.storage, previous, next)
        )
    }

    get confirmedRoute(): { from: DeliveryPoint; to: DeliveryPoint } | null {
        const from = this.cities.find(({ id }) => id === this.fromCity?.id)
        const to = this.cities.find(({ id }) => id === this.toCity?.id)

        return from && to ? { from, to } : null
    }

    get visiblePackages() {
        return this.packageTypes.filter(packageType => packageType.id !== 'bag' && packageType.id !== 'pallet')
    }

    selectFromCity = (city: DeliveryPoint) => {
        if (city.id !== this.fromCity?.id) {
            this.resetCalculation()
        }

        this.fromCity = city
    }

    selectToCity = (city: DeliveryPoint) => {
        if (city.id !== this.toCity?.id) {
            this.resetCalculation()
        }

        this.toCity = city
    }

    selectPackageType = (packageType: PackageType) => {
        if (packageType.id !== this.packageType?.id) {
            this.resetCalculation()
        }

        this.packageType = packageType
    }

    setRecipient = (data: RecipientData) => {
        this.recipient = data
    }

    setSender = (data: RecipientData) => {
        this.sender = data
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

        return true
    }
    setPickupAddress = (data: AddressData) => {
        this.pickupAddress = data
    }
    setDeliveryAddress = (data: AddressData) => {
        this.deliveryAddress = data
    }

    setLeaveAtDoor = (value: boolean) => {
        this.leaveAtDoor = value
    }

    setPayer = (value: Payer) => {
        this.payer = value
    }

    /**
     * Calculates the tariffs for the selected route and package. Returns true only when this call produced them,
     * so the caller moves on after a successful calculation and never on tariffs left from an earlier one.
     * Without a package, or while a calculation is in flight, nothing is sent and the result is false.
     */
    calculateDelivery = async (): Promise<boolean> => {
        if (this.isCalculating) {
            return false
        }

        if (!this.packageType) {
            this.calculationError = { kind: 'missingPackage' }

            return false
        }

        const route = this.confirmedRoute

        if (!route) {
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
                latitude: route.from.latitude,
                longitude: route.from.longitude,
            },
            receiverPoint: {
                latitude: route.to.latitude,
                longitude: route.to.longitude,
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

            if (response.options.length === 0) {
                runInAction(() => {
                    this.calculationError = { kind: 'noOptions' }
                })

                return false
            }

            runInAction(() => {
                this.deliveryOptions = response.options
                this.calculatedPackageId = packageId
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

        const { selectedDeliveryOption, confirmedRoute } = this
        const dtoResult = createOrderDto({
            packageId: this.calculatedPackageId,
            optionType: selectedDeliveryOption?.type ?? null,
            senderPointId: confirmedRoute?.from.id ?? null,
            receiverPointId: confirmedRoute?.to.id ?? null,
            sender: this.sender,
            receiver: this.recipient,
            senderAddress: this.pickupAddress,
            receiverAddress: this.deliveryAddress,
            isNonContact: this.leaveAtDoor,
            payer: this.payer,
        })

        if (!dtoResult.ok || !selectedDeliveryOption || !confirmedRoute) {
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
            fromCityName: confirmedRoute.from.name,
            toCityName: confirmedRoute.to.name,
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
    }

    loadReferenceData = async () => {
        await Promise.all([
            this.cities.length > 0 ? null : this.fetchCities(),
            this.packageTypes.length > 0 ? null : this.fetchPackageTypes(),
        ])
    }

    fetchCities = async () => {
        if (this.isLoadingCities) {
            return
        }

        this.isLoadingCities = true
        this.citiesError = null

        try {
            const response = await apiClientV1.get('delivery/points').json<DeliveryPointsResponse>()

            runInAction(() => {
                if (!response.success) {
                    this.citiesError = { kind: 'rejected', reason: getBackendReason(response) }
                } else if (!Array.isArray(response.points) || !response.points.every(isDeliveryPoint)) {
                    this.citiesError = { kind: 'server' }
                } else if (response.points.length === 0) {
                    this.citiesError = { kind: 'empty' }
                } else {
                    this.applyCities(response.points)
                }
            })
        } catch (error) {
            runInAction(() => {
                this.citiesError = toRequestError(error)
            })
        } finally {
            runInAction(() => {
                this.isLoadingCities = false
            })
        }
    }

    private applyCities(points: DeliveryPoint[]) {
        const fromCity = points.find(({ id }) => id === this.fromCity?.id) ?? null
        const toCity = points.find(({ id }) => id === this.toCity?.id) ?? null

        if (!fromCity || !toCity || !isSamePoint(this.fromCity, fromCity) || !isSamePoint(this.toCity, toCity)) {
            this.resetCalculation()
        }

        this.cities = points
        this.fromCity = fromCity
        this.toCity = toCity
    }

    fetchPackageTypes = async () => {
        if (this.isLoadingPackageTypes) {
            return
        }

        this.isLoadingPackageTypes = true
        this.packageTypesError = null

        try {
            const response = await apiClientV1.get('delivery/package/types').json<PackageTypesResponse>()

            runInAction(() => {
                if (!response.success) {
                    this.packageTypesError = { kind: 'rejected', reason: getBackendReason(response) }
                } else if (!Array.isArray(response.packages)) {
                    this.packageTypesError = { kind: 'server' }
                } else if (response.packages.length === 0) {
                    this.packageTypesError = { kind: 'empty' }
                } else {
                    this.applyPackageTypes(response.packages)
                }
            })
        } catch (error) {
            runInAction(() => {
                this.packageTypesError = toRequestError(error)
            })
        } finally {
            runInAction(() => {
                this.isLoadingPackageTypes = false
            })
        }
    }

    private applyPackageTypes(packages: PackageType[]) {
        this.packageTypes = packages

        // After a reload the cities and tariffs are restored from localStorage: show the package they were
        // calculated for too, instead of «Выберите размер» next to a calculation that has one.
        const calculatedPackage = this.visiblePackages.find(({ id }) => id === this.calculatedPackageId)

        if (this.calculatedPackageId && !calculatedPackage) {
            this.resetCalculation()
        } else if (!this.packageType && calculatedPackage) {
            this.packageType = calculatedPackage

            if (this.calculationError?.kind === 'missingPackage') {
                this.calculationError = null
            }
        }
    }
}
