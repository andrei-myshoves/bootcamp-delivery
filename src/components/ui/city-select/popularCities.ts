import type { IntlShape } from 'react-intl'

import type { MessageId } from '@/app/i18n'
import type { DeliveryPoint, PopularCity } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

interface PopularCityOption {
    id: string
    label: MessageId
}

export const FROM_POPULAR_CITIES: readonly PopularCityOption[] = [
    { id: '2', label: 'city.stPetersburg' },
    { id: '3', label: 'city.novosibirsk' },
    { id: '12', label: 'city.tomsk' },
]

export const TO_POPULAR_CITIES: readonly PopularCityOption[] = [
    { id: '3', label: 'city.novosibirsk' },
    { id: '12', label: 'city.tomsk' },
    { id: '1', label: 'city.moscow' },
]

export const resolvePopularCities = (
    options: readonly PopularCityOption[],
    cities: DeliveryPoint[],
    isLoadingCities: boolean,
    formatMessage: IntlShape['formatMessage']
): PopularCity[] =>
    options.flatMap(({ id, label }): PopularCity[] => {
        const name = formatMessage({ id: label })
        const city = cities.find(point => point.id === id)

        if (city) {
            return [{ name, city }]
        }

        return isLoadingCities ? [{ name, city: null }] : []
    })
