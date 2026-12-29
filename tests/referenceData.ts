import type { Page } from '@playwright/test'

export const moscow = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
export const stPetersburg = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
export const novosibirsk = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
export const tomsk = { id: '12', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }

const packages = [
    { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' },
    { id: 'box-s', name: 'Короб S', length: '23', width: '19', height: '10', weight: '1' },
    { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' },
    { id: 'box-l', name: 'Короб L', length: '31', width: '25', height: '38', weight: '10' },
    { id: 'box-xl', name: 'Короб XL', length: '60', width: '35', height: '30', weight: '15' },
]

export const mockReferenceData = async (page: Page) => {
    await page.route('**/delivery/points', route =>
        route.fulfill({ json: { success: true, points: [moscow, stPetersburg, novosibirsk, tomsk] } })
    )
    await page.route('**/delivery/package/types', route =>
        route.fulfill({ json: { success: true, reason: '', packages } })
    )
}

export const seedDraft = async (page: Page, draft: Record<string, unknown>) => {
    await mockReferenceData(page)
    await page.goto('/')
    await page.evaluate(
        values => {
            localStorage.clear()

            for (const [key, value] of Object.entries(values)) {
                localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
            }
        },
        { fromCity: moscow, toCity: stPetersburg, ...draft }
    )
}
