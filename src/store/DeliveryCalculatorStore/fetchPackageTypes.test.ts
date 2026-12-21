import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    DeliveryCalculatorStore,
    type DeliveryOption,
    type PackageType,
} from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const envelope: PackageType = { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' }
const boxM: PackageType = { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' }
const bag: PackageType = { id: 'bag', name: 'Пакет', length: '40', width: '30', height: '5', weight: '1' }
const moscow = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const stPetersburg = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
const express: DeliveryOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }

const packageTypesResponse = { success: true, reason: '', packages: [envelope, boxM] }

describe('DeliveryCalculatorStore.fetchPackageTypes', () => {
    const fetchMock = vi.fn<typeof fetch>()

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('brings back the package of a restored calculation after a reload', async () => {
        localStorage.setItem('fromCity', JSON.stringify(moscow))
        localStorage.setItem('toCity', JSON.stringify(stPetersburg))
        localStorage.setItem('deliveryOptions', JSON.stringify([express]))
        localStorage.setItem('calculatedPackageId', 'box-m')
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse(packageTypesResponse))

        await store.fetchPackageTypes()

        expect(store.packageType).toEqual(boxM)
        // Restoring the form does not drop the calculation it belongs to.
        expect(store.deliveryOptions).toEqual([express])
        expect(store.calculatedPackageId).toBe('box-m')
    })

    it('leaves the package empty when nothing was calculated', async () => {
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse(packageTypesResponse))

        await store.fetchPackageTypes()

        expect(store.packageType).toBeNull()
    })

    it.each([
        ['is no longer offered', 'pallet', packageTypesResponse],
        ['is hidden from the package list', 'bag', { ...packageTypesResponse, packages: [envelope, boxM, bag] }],
    ])(
        'drops a restored calculation whose package %s, so its tariffs cannot be used',
        async (_case, packageId, response) => {
            localStorage.setItem('deliveryOptions', JSON.stringify([express]))
            localStorage.setItem('selectedDeliveryOption', JSON.stringify(express))
            localStorage.setItem('calculatedPackageId', packageId)
            const store = new DeliveryCalculatorStore()
            fetchMock.mockResolvedValueOnce(jsonResponse(response))

            await store.fetchPackageTypes()

            expect(store.packageType).toBeNull()
            expect(store.deliveryOptions).toEqual([])
            expect(store.selectedDeliveryOption).toBeNull()
            expect(store.calculatedPackageId).toBeNull()
            expect(localStorage.getItem('deliveryOptions')).toBeNull()
            expect(localStorage.getItem('calculatedPackageId')).toBeNull()
        }
    )

    it('does not bring back a package saved without the tariffs calculated for it', async () => {
        localStorage.setItem('calculatedPackageId', 'box-m')
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse(packageTypesResponse))

        await store.fetchPackageTypes()

        expect(store.calculatedPackageId).toBeNull()
        expect(store.packageType).toBeNull()
        expect(localStorage.getItem('calculatedPackageId')).toBeNull()
    })

    it('keeps a package the user has already picked', async () => {
        localStorage.setItem('deliveryOptions', JSON.stringify([express]))
        localStorage.setItem('calculatedPackageId', 'box-m')
        const store = new DeliveryCalculatorStore()
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValueOnce(jsonResponse(packageTypesResponse))

        await store.fetchPackageTypes()

        expect(store.packageType).toEqual(envelope)
    })
})
