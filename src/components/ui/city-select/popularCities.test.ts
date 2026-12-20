import { describe, expect, it } from 'vitest'

import type { DeliveryPoint } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { FROM_POPULAR_CITIES, resolvePopularCities, TO_POPULAR_CITIES } from './popularCities'

const moscow: DeliveryPoint = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const stPetersburg: DeliveryPoint = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
const novosibirsk: DeliveryPoint = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
const tomsk: DeliveryPoint = { id: '12', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }

describe('resolvePopularCities', () => {
    it('links every popular city to the backend point with its id, in the order of the list', () => {
        const cities = [moscow, stPetersburg, novosibirsk, tomsk]

        expect(resolvePopularCities(FROM_POPULAR_CITIES, cities, false)).toEqual([
            { name: 'Санкт-Петербург', city: stPetersburg },
            { name: 'Новосибирск', city: novosibirsk },
            { name: 'Томск', city: tomsk },
        ])
        expect(resolvePopularCities(TO_POPULAR_CITIES, cities, false).map(({ city }) => city)).toEqual([
            novosibirsk,
            tomsk,
            moscow,
        ])
    })

    it('shows the name the backend gives, not the placeholder spelling', () => {
        const renamed = { ...stPetersburg, name: 'Санкт‑Петербург (СПб)' }

        expect(resolvePopularCities(FROM_POPULAR_CITIES, [renamed], false)).toEqual([
            { name: 'Санкт‑Петербург (СПб)', city: renamed },
        ])
    })

    it('does not link a city by its name when the id is different', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [{ ...tomsk, id: '4' }], false)).toEqual([])
    })

    it('keeps an invisible place for every popular city while the list is loading', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [], true)).toEqual([
            { name: 'Санкт-Петербург', city: null },
            { name: 'Новосибирск', city: null },
            { name: 'Томск', city: null },
        ])
    })

    it('drops a popular city the loaded list does not have', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [moscow, stPetersburg], false)).toEqual([
            { name: 'Санкт-Петербург', city: stPetersburg },
        ])
    })
})
