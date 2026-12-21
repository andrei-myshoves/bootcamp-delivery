import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { LOCALE, messages } from '@/app/i18n'
import type { DeliveryPoint } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { FROM_POPULAR_CITIES, resolvePopularCities, TO_POPULAR_CITIES } from './popularCities'

const moscow: DeliveryPoint = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const stPetersburg: DeliveryPoint = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
const novosibirsk: DeliveryPoint = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
const tomsk: DeliveryPoint = { id: '12', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
const cities = [moscow, stPetersburg, novosibirsk, tomsk]

const { formatMessage } = createIntl({ locale: LOCALE, messages })

describe('resolvePopularCities', () => {
    it('keeps the backend ids of the popular cities in their order', () => {
        expect(FROM_POPULAR_CITIES.map(({ id }) => id)).toEqual(['2', '3', '12'])
        expect(TO_POPULAR_CITIES.map(({ id }) => id)).toEqual(['3', '12', '1'])
    })

    it('links every popular city to the backend point with its id and labels it from the dictionary', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, cities, false, formatMessage)).toEqual([
            { name: 'Санкт-Петербург', city: stPetersburg },
            { name: 'Новосибирск', city: novosibirsk },
            { name: 'Томск', city: tomsk },
        ])
        expect(resolvePopularCities(TO_POPULAR_CITIES, cities, false, formatMessage)).toEqual([
            { name: 'Новосибирск', city: novosibirsk },
            { name: 'Томск', city: tomsk },
            { name: 'Москва', city: moscow },
        ])
    })

    it('labels a city from the dictionary but keeps the backend point when the backend spells it otherwise', () => {
        const renamed = { ...stPetersburg, name: 'Санкт‑Петербург (СПб)' }

        expect(resolvePopularCities(FROM_POPULAR_CITIES, [renamed], false, formatMessage)).toEqual([
            { name: 'Санкт-Петербург', city: renamed },
        ])
    })

    it('changes only the label with another locale, not the backend points it links to', () => {
        const english = createIntl({
            locale: 'en',
            messages: {
                ...messages,
                'city.stPetersburg': 'Saint Petersburg',
                'city.novosibirsk': 'Novosibirsk',
                'city.tomsk': 'Tomsk',
            },
        })

        expect(resolvePopularCities(FROM_POPULAR_CITIES, cities, false, english.formatMessage)).toEqual([
            { name: 'Saint Petersburg', city: stPetersburg },
            { name: 'Novosibirsk', city: novosibirsk },
            { name: 'Tomsk', city: tomsk },
        ])
    })

    it('does not link a city by its name when the id is different', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [{ ...tomsk, id: '4' }], false, formatMessage)).toEqual([])
    })

    it('keeps an invisible place labelled from the dictionary for every popular city while the list is loading', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [], true, formatMessage)).toEqual([
            { name: 'Санкт-Петербург', city: null },
            { name: 'Новосибирск', city: null },
            { name: 'Томск', city: null },
        ])
    })

    it('drops a popular city the loaded list does not have', () => {
        expect(resolvePopularCities(FROM_POPULAR_CITIES, [moscow, stPetersburg], false, formatMessage)).toEqual([
            { name: 'Санкт-Петербург', city: stPetersburg },
        ])
    })
})
