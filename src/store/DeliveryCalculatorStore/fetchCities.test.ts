import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    DeliveryCalculatorStore,
    type DeliveryOption,
    type DeliveryPoint,
    type PackageType,
} from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const moscow: DeliveryPoint = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const stPetersburg: DeliveryPoint = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
const tomsk: DeliveryPoint = { id: '12', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
const points = [moscow, stPetersburg, tomsk]
const envelope: PackageType = { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' }
const express: DeliveryOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }

const pointsResponse = () => jsonResponse({ success: true, points })
const packageTypesResponse = () => jsonResponse({ success: true, reason: '', packages: [envelope] })

const saveRoute = (from: DeliveryPoint, to: DeliveryPoint) => {
    localStorage.setItem('fromCity', JSON.stringify(from))
    localStorage.setItem('toCity', JSON.stringify(to))
}

const saveCalculation = () => {
    localStorage.setItem('deliveryOptions', JSON.stringify([express]))
    localStorage.setItem('selectedDeliveryOption', JSON.stringify(express))
    localStorage.setItem('calculatedPackageId', 'envelope')
}

describe('DeliveryCalculatorStore city list', () => {
    const fetchMock = vi.fn<typeof fetch>()

    const requestsTo = (path: string) =>
        fetchMock.mock.calls.filter(([input]) => new Request(input).url.endsWith(path)).length

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('has no cities and no route before the backend list arrives', () => {
        const store = new DeliveryCalculatorStore()

        expect(store.fromCity).toBeNull()
        expect(store.toCity).toBeNull()
        expect(store.cities).toEqual([])
        expect(store.confirmedRoute).toBeNull()
        expect(store.isLoadingCities).toBe(false)
    })

    it('is loading while the list is requested and keeps the loaded backend points', async () => {
        const store = new DeliveryCalculatorStore()
        let answer: () => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise<void>(resolve => (answer = resolve)).then(pointsResponse))

        const loading = store.fetchCities()

        expect(store.isLoadingCities).toBe(true)

        answer()
        await loading

        expect(store.isLoadingCities).toBe(false)
        expect(store.cities).toEqual(points)
        expect(store.citiesError).toBeNull()
    })

    it('replaces restored cities with the backend points of the same id, so their coordinates are current', async () => {
        saveRoute({ ...moscow, latitude: 0, longitude: 0 }, { ...stPetersburg, name: 'Питер' })
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(pointsResponse())

        await store.fetchCities()

        expect(store.fromCity).toEqual(moscow)
        expect(store.toCity).toEqual(stPetersburg)
        expect(store.confirmedRoute).toEqual({ from: moscow, to: stPetersburg })
        expect(JSON.parse(localStorage.getItem('fromCity') ?? 'null')).toEqual(moscow)
    })

    it('does not confirm a city by its name: a restored city whose id is not in the list is dropped', async () => {
        saveRoute({ ...moscow, id: '99' }, stPetersburg)
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(pointsResponse())

        await store.fetchCities()

        expect(store.fromCity).toBeNull()
        expect(store.toCity).toEqual(stPetersburg)
        expect(store.confirmedRoute).toBeNull()
        expect(localStorage.getItem('fromCity')).toBeNull()
    })

    it('keeps a restored calculation whose route the backend confirms unchanged', async () => {
        saveRoute(moscow, stPetersburg)
        saveCalculation()
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(pointsResponse())

        await store.fetchCities()

        expect(store.deliveryOptions).toEqual([express])
        expect(store.selectedDeliveryOption).toEqual(express)
        expect(store.calculatedPackageId).toBe('envelope')
    })

    it.each([
        ['a city of the route is no longer offered', { ...stPetersburg, id: '99' }],
        ['a city of the route moved', { ...stPetersburg, latitude: 0, longitude: 0 }],
    ])('drops a restored calculation when %s', async (_case, savedTo) => {
        saveRoute(moscow, savedTo)
        saveCalculation()
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(pointsResponse())

        await store.fetchCities()

        expect(store.deliveryOptions).toEqual([])
        expect(store.selectedDeliveryOption).toBeNull()
        expect(store.calculatedPackageId).toBeNull()
        expect(localStorage.getItem('deliveryOptions')).toBeNull()
        expect(localStorage.getItem('calculatedPackageId')).toBeNull()
    })

    it.each([
        ['a lost connection', () => fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')), 'network'],
        ['a server error', () => fetchMock.mockImplementation(async () => jsonResponse({}, 500)), 'server'],
        [
            'a rejection',
            () => fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, reason: 'Нет доступа' })),
            'rejected',
        ],
        [
            'a broken list',
            () => fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, points: [{}] })),
            'server',
        ],
        ['an empty list', () => fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, points: [] })), 'empty'],
    ])('reports %s instead of throwing and keeps the route unconfirmed', async (_case, fail, kind) => {
        saveRoute(moscow, stPetersburg)
        const store = new DeliveryCalculatorStore()
        fail()

        await expect(store.fetchCities()).resolves.toBeUndefined()

        expect(store.citiesError?.kind).toBe(kind)
        expect(store.isLoadingCities).toBe(false)
        expect(store.cities).toEqual([])
        expect(store.confirmedRoute).toBeNull()
    })

    it('sends one request when the list is asked for again while it is loading', async () => {
        const store = new DeliveryCalculatorStore()
        let answer: () => void = () => {}
        fetchMock.mockReturnValueOnce(new Promise<void>(resolve => (answer = resolve)).then(pointsResponse))

        const first = store.fetchCities()
        const second = store.fetchCities()
        answer()
        await Promise.all([first, second])

        expect(requestsTo('/delivery/points')).toBe(1)
        expect(store.cities).toEqual(points)
    })
})

describe('DeliveryCalculatorStore.loadReferenceData', () => {
    const fetchMock = vi.fn<typeof fetch>()

    const requestsTo = (path: string) =>
        fetchMock.mock.calls.filter(([input]) => new Request(input).url.endsWith(path)).length

    const answer = (responses: {
        points: () => Response | Promise<Response>
        types: () => Response | Promise<Response>
    }) =>
        fetchMock.mockImplementation(async input => {
            const { pathname } = new URL(new Request(input).url)

            return pathname.endsWith('/delivery/points') ? responses.points() : responses.types()
        })

    beforeEach(() => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('loads the cities and the package types once, also when started again', async () => {
        const store = new DeliveryCalculatorStore()
        answer({ points: pointsResponse, types: packageTypesResponse })

        await Promise.all([store.loadReferenceData(), store.loadReferenceData()])
        await store.loadReferenceData()

        expect(requestsTo('/delivery/points')).toBe(1)
        expect(requestsTo('/delivery/package/types')).toBe(1)
        expect(store.cities).toEqual(points)
        expect(store.packageTypes).toEqual([envelope])
    })

    it('keeps the cities when only the package types fail, and the other way round', async () => {
        const citiesOnly = new DeliveryCalculatorStore()
        answer({ points: pointsResponse, types: () => jsonResponse({}, 500) })
        await citiesOnly.loadReferenceData()

        expect(citiesOnly.cities).toEqual(points)
        expect(citiesOnly.citiesError).toBeNull()
        expect(citiesOnly.packageTypes).toEqual([])
        expect(citiesOnly.packageTypesError).toEqual({ kind: 'server' })

        const typesOnly = new DeliveryCalculatorStore()
        answer({ points: () => Promise.reject(new TypeError('Failed to fetch')), types: packageTypesResponse })
        await typesOnly.loadReferenceData()

        expect(typesOnly.cities).toEqual([])
        expect(typesOnly.citiesError).toEqual({ kind: 'network' })
        expect(typesOnly.packageTypes).toEqual([envelope])
        expect(typesOnly.packageTypesError).toBeNull()
    })

    it('retries only what failed and clears the error once it loads', async () => {
        const store = new DeliveryCalculatorStore()
        answer({ points: () => jsonResponse({}, 500), types: packageTypesResponse })
        await store.loadReferenceData()
        const failedPointRequests = requestsTo('/delivery/points')
        answer({ points: pointsResponse, types: packageTypesResponse })

        await store.loadReferenceData()

        expect(requestsTo('/delivery/points')).toBe(failedPointRequests + 1)
        expect(requestsTo('/delivery/package/types')).toBe(1)
        expect(store.citiesError).toBeNull()
        expect(store.cities).toEqual(points)
    })

    it('reports an empty package list and a broken one', async () => {
        const store = new DeliveryCalculatorStore()
        answer({ points: pointsResponse, types: () => jsonResponse({ success: true, reason: '', packages: [] }) })
        await store.loadReferenceData()

        expect(store.packageTypesError).toEqual({ kind: 'empty' })

        answer({ points: pointsResponse, types: () => jsonResponse({ success: true, reason: '' }) })
        await store.loadReferenceData()

        expect(store.packageTypesError).toEqual({ kind: 'server' })
        expect(store.isLoadingPackageTypes).toBe(false)
    })
})
