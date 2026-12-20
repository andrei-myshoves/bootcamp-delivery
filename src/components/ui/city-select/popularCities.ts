import type { DeliveryPoint, PopularCity } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

interface PopularCityOption {
    id: string
    placeholder: string
}

export const FROM_POPULAR_CITIES: readonly PopularCityOption[] = [
    { id: '2', placeholder: 'Санкт-Петербург' },
    { id: '3', placeholder: 'Новосибирск' },
    { id: '12', placeholder: 'Томск' },
]

export const TO_POPULAR_CITIES: readonly PopularCityOption[] = [
    { id: '3', placeholder: 'Новосибирск' },
    { id: '12', placeholder: 'Томск' },
    { id: '1', placeholder: 'Москва' },
]

export const resolvePopularCities = (
    options: readonly PopularCityOption[],
    cities: DeliveryPoint[],
    isLoadingCities: boolean
): PopularCity[] =>
    options.flatMap(({ id, placeholder }): PopularCity[] => {
        const city = cities.find(point => point.id === id)

        if (city) {
            return [{ name: city.name, city }]
        }

        return isLoadingCities ? [{ name: placeholder, city: null }] : []
    })
