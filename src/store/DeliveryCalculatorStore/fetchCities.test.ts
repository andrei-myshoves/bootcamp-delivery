import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DeliveryCalculatorStore, type DeliveryPoint } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const points: DeliveryPoint[] = [
    { id: '1', name: 'Москва', latitude: 55.75, longitude: 37.61 },
    { id: '2', name: 'Санкт-Петербург', latitude: 59.93, longitude: 30.33 },
    { id: '3', name: 'Новосибирск', latitude: 55.03, longitude: 82.92 },
    { id: '4', name: 'Томск', latitude: 56.48, longitude: 84.95 },
]

describe('DeliveryCalculatorStore.fetchCities', () => {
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

    it('keeps the popular cities in place while loading and links them once the list arrives', async () => {
        const store = new DeliveryCalculatorStore()
        let answer: () => void = () => {}
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (answer = resolve)).then(() => jsonResponse({ success: true, points }))
        )

        const loading = store.fetchCities()

        expect(store.isLoadingCities).toBe(true)
        expect(store.fromPopularCities.map(({ name, city }) => [name, city])).toEqual([
            ['Санкт-Петербург', null],
            ['Новосибирск', null],
            ['Томск', null],
        ])

        answer()
        await loading

        expect(store.isLoadingCities).toBe(false)
        expect(store.fromPopularCities).toEqual([
            { name: 'Санкт-Петербург', city: points[1] },
            { name: 'Новосибирск', city: points[2] },
            { name: 'Томск', city: points[3] },
        ])
    })

    it('leaves no reserved places when the list cannot be loaded', async () => {
        const store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))

        await expect(store.fetchCities()).rejects.toThrow()

        expect(store.isLoadingCities).toBe(false)
        expect(store.fromPopularCities).toEqual([])
        expect(store.toPopularCities).toEqual([])
    })

    it('stays loading until the latest of overlapping requests ends', async () => {
        const store = new DeliveryCalculatorStore()
        let answerSecond: () => void = () => {}
        fetchMock.mockResolvedValueOnce(jsonResponse({}, 404))
        fetchMock.mockReturnValueOnce(
            new Promise<void>(resolve => (answerSecond = resolve)).then(() => jsonResponse({ success: true, points }))
        )

        const first = store.fetchCities()
        const second = store.fetchCities()
        await expect(first).rejects.toThrow()

        expect(store.isLoadingCities).toBe(true)
        expect(store.fromPopularCities.every(({ city }) => city === null)).toBe(true)

        answerSecond()
        await second

        expect(store.isLoadingCities).toBe(false)
        expect(store.fromPopularCities.map(({ city }) => city)).toEqual([points[1], points[2], points[3]])
    })
})
