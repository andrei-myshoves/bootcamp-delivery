import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    DeliveryCalculatorStore,
    type DeliveryOption,
    type PackageType,
} from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const envelope: PackageType = { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' }
const boxM: PackageType = { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' }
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

    it('leaves the package empty when the calculated package is no longer offered', async () => {
        localStorage.setItem('deliveryOptions', JSON.stringify([express]))
        localStorage.setItem('calculatedPackageId', 'pallet')
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse(packageTypesResponse))

        await store.fetchPackageTypes()

        expect(store.packageType).toBeNull()
    })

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
