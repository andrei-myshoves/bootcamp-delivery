import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DeliveryCalculatorStore, type DeliveryOption, type PackageType } from '@/store/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const envelope: PackageType = { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' }
const boxM: PackageType = { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' }
const moscow = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const novosibirsk = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
const options: DeliveryOption[] = [
    { id: 'default', price: 63389, days: 8, name: 'Стандартная доставка', type: 'default' },
    { id: 'express', price: 126778, days: 4, name: 'Экспресс-доставка', type: 'express' },
]

describe('DeliveryCalculatorStore.calculateDelivery', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let store: DeliveryCalculatorStore

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)

        store = new DeliveryCalculatorStore()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('sends nothing and reports no result without a package', async () => {
        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(fetchMock).not.toHaveBeenCalled()
        expect(store.calculationError).toBeNull()
    })

    it('reports a successful calculation and keeps its tariffs', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse({ success: true, options }))

        await expect(store.calculateDelivery()).resolves.toBe(true)

        expect(store.deliveryOptions).toEqual(options)
        expect(store.calculatedPackageId).toBe('envelope')
        expect(store.calculationError).toBeNull()
        expect(store.isCalculating).toBe(false)
    })

    it('reports no result while a calculation is in flight', async () => {
        let respond: (response: Response) => void = () => {}
        store.selectPackageType(envelope)
        fetchMock.mockReturnValue(new Promise(resolve => (respond = resolve)))

        const first = store.calculateDelivery()

        expect(store.isCalculating).toBe(true)
        await expect(store.calculateDelivery()).resolves.toBe(false)

        respond(jsonResponse({ success: true, options }))

        await expect(first).resolves.toBe(true)
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('keeps the backend reason when the calculation is rejected', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse({ success: false, reason: 'Город недоступен' }))

        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(store.calculationError).toEqual({ kind: 'rejected', reason: 'Город недоступен' })
    })

    it('treats a successful response without tariffs as a server error', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse({ success: true }))

        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(store.calculationError).toEqual({ kind: 'server' })
        expect(store.deliveryOptions).toEqual([])
    })

    it('classifies a validation error, a server error and a lost connection', async () => {
        store.selectPackageType(envelope)

        fetchMock.mockResolvedValueOnce(jsonResponse({ message: ['weight must be positive'] }, 400))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'rejected', reason: 'weight must be positive' })

        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'server' })

        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'network' })
        expect(store.isCalculating).toBe(false)
    })

    it('does not report the tariffs of an earlier calculation as a result of a failed one', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))
        await store.calculateDelivery()

        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))

        await expect(store.calculateDelivery()).resolves.toBe(false)
    })

    it('clears the previous error when a new calculation starts and succeeds', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
        await store.calculateDelivery()

        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))

        await expect(store.calculateDelivery()).resolves.toBe(true)
        expect(store.calculationError).toBeNull()
    })

    it('clears the error when a calculation input changes', async () => {
        const failCalculation = async () => {
            fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
            await store.calculateDelivery()
            expect(store.calculationError).not.toBeNull()
        }

        store.selectPackageType(envelope)

        await failCalculation()
        store.selectPackageType(boxM)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.selectFromCity(moscow)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.selectToCity(novosibirsk)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.resetCalculationError()
        expect(store.calculationError).toBeNull()
    })
})
