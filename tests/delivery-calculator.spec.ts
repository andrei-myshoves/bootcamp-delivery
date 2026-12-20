import { test, expect, type Page } from '@playwright/test'

const cities = {
    success: true,
    points: [
        {
            id: '1',
            name: 'Москва',
            latitude: 55.7558,
            longitude: 37.6173,
        },
        {
            id: '2',
            name: 'Санкт-Петербург',
            latitude: 59.9343,
            longitude: 30.3351,
        },
        {
            id: '3',
            name: 'Новосибирск',
            latitude: 55.0084,
            longitude: 82.9357,
        },
    ],
}

const packages = {
    success: true,
    reason: '',
    packages: [
        {
            id: 'box-s',
            name: 'Короб S',
            length: '20',
            width: '20',
            height: '20',
            weight: '5',
        },
        {
            id: 'box-m',
            name: 'Короб M',
            length: '30',
            width: '30',
            height: '30',
            weight: '10',
        },
        {
            id: 'bag',
            name: 'Пакет',
            length: '30',
            width: '20',
            height: '10',
            weight: '3',
        },
        {
            id: 'pallet',
            name: 'Палета',
            length: '120',
            width: '80',
            height: '15',
            weight: '500',
        },
    ],
}

test.describe('Delivery calculator', () => {
    test.beforeEach(async ({ page }) => {
        await page.route('**/delivery/points', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(cities),
            })
        })

        await page.route('**/delivery/package/types', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(packages),
            })
        })

        await page.goto('/')
    })

    test('user can select a departure city', async ({ page }) => {
        const cityTrigger = page.getByTestId('city-select-trigger').first()

        await cityTrigger.click()

        const dialog = page.getByRole('dialog')

        await expect(dialog).toBeVisible()

        await dialog
            .getByRole('button', {
                name: 'Санкт-Петербург',
            })
            .click()

        await expect(cityTrigger).toContainText('Санкт-Петербург')
    })

    test('user can close city sheet', async ({ page }) => {
        const cityTrigger = page.getByTestId('city-select-trigger').first()

        await cityTrigger.click()

        const dialog = page.getByRole('dialog')

        await expect(dialog).toBeVisible()

        await dialog
            .getByRole('button', {
                name: 'Закрыть',
            })
            .click()

        await expect(dialog).not.toBeVisible()
    })

    test('user can select a package type', async ({ page }) => {
        const packageTrigger = page.getByRole('button', { name: 'Выберите размер' })

        await packageTrigger.click()

        const dialog = page.getByRole('dialog')

        await expect(dialog).toBeVisible()

        await dialog.getByRole('button', { name: /Короб M/ }).click()

        await expect(page.getByRole('button', { name: /Короб M/ })).toBeVisible()
    })

    test('user can switch to exact package size', async ({ page }) => {
        const packageTrigger = page.getByRole('button', {
            name: 'Выберите размер',
        })

        await packageTrigger.click()

        const dialog = page.getByRole('dialog')

        await dialog
            .getByRole('button', {
                name: 'Точные',
            })
            .click()

        await expect(dialog.getByLabel('Длина')).toBeVisible()
        await expect(dialog.getByLabel('Ширина')).toBeVisible()
        await expect(dialog.getByLabel('Высота')).toBeVisible()
        await expect(dialog.getByLabel('Вес')).toBeVisible()
    })

    test('user can complete delivery calculator form', async ({ page }) => {
        const fromCityTrigger = page.getByTestId('city-select-trigger').nth(0)
        const toCityTrigger = page.getByTestId('city-select-trigger').nth(1)
        const packageTrigger = page.getByRole('button', { name: 'Выберите размер' })

        await fromCityTrigger.click()
        await page.getByRole('dialog').getByRole('button', { name: 'Санкт-Петербург' }).click()

        await toCityTrigger.click()
        await page.getByRole('dialog').getByRole('button', { name: 'Новосибирск' }).click()

        await packageTrigger.click()
        await page
            .getByRole('dialog')
            .getByRole('button', { name: /Короб M/ })
            .click()

        await expect(fromCityTrigger).toContainText('Санкт-Петербург')
        await expect(toCityTrigger).toContainText('Новосибирск')
        await expect(page.getByRole('button', { name: /Короб M/ })).toBeVisible()
    })

    test('calculate stays disabled until a package size is selected', async ({ page }) => {
        const calculateButton = page.getByRole('button', { name: 'Рассчитать' })

        await expect(calculateButton).toBeDisabled()

        await page.getByRole('button', { name: 'Выберите размер' }).click()
        await page
            .getByRole('dialog')
            .getByRole('button', { name: /Короб M/ })
            .click()

        await expect(calculateButton).toBeEnabled()
    })

    test('user stays on the calculator and sees the error when the calculation fails', async ({ page }) => {
        let calculationResponse = { status: 500, body: '{}' }

        await page.route('**/delivery/calc', async route => {
            await route.fulfill({ ...calculationResponse, contentType: 'application/json' })
        })

        await page.getByRole('button', { name: 'Выберите размер' }).click()
        await page
            .getByRole('dialog')
            .getByRole('button', { name: /Короб M/ })
            .click()
        await page.getByRole('button', { name: 'Рассчитать' }).click()

        await expect(page.getByRole('alert')).toHaveText('Не удалось рассчитать доставку. Попробуйте ещё раз')
        await expect(page).toHaveURL('/')

        calculationResponse = {
            status: 201,
            body: JSON.stringify({
                success: true,
                options: [{ id: 'express', price: 126778, days: 4, name: 'Экспресс-доставка', type: 'express' }],
            }),
        }

        await page.getByRole('button', { name: 'Рассчитать' }).click()

        await expect(page).toHaveURL('/deliverymethod')
    })

    test.describe('tariffs of an earlier calculation', () => {
        const calculated = {
            success: true,
            options: [{ id: 'express', price: 126778, days: 4, name: 'Экспресс-доставка', type: 'express' }],
        }

        /** Calculates for «Короб M», opens the delivery type step and comes back to the calculator. */
        const calculateAndComeBack = async (page: Page) => {
            await page.getByRole('button', { name: 'Выберите размер' }).click()
            await page
                .getByRole('dialog')
                .getByRole('button', { name: /Короб M/ })
                .click()
            await page.getByRole('button', { name: 'Рассчитать' }).click()
            await expect(page).toHaveURL('/deliverymethod')

            await page.goBack()
            await expect(page).toHaveURL('/')
        }

        test('are dropped when the destination city changes', async ({ page }) => {
            await page.route('**/delivery/calc', route => route.fulfill({ status: 201, json: calculated }))
            await calculateAndComeBack(page)

            await page.getByTestId('city-select-trigger').nth(1).click()
            await page.getByRole('dialog').getByRole('button', { name: 'Новосибирск' }).click()
            await page.goto('/deliverymethod')

            await expect(page).toHaveURL('/')
        })

        test('are not kept after a failed calculation', async ({ page }) => {
            let calculation: { status: number; json: object } = { status: 201, json: calculated }
            await page.route('**/delivery/calc', route => route.fulfill(calculation))
            await calculateAndComeBack(page)

            calculation = { status: 500, json: {} }
            await page.getByRole('button', { name: 'Рассчитать' }).click()
            await expect(page.getByRole('alert')).toBeVisible()
            await page.goto('/deliverymethod')

            await expect(page).toHaveURL('/')
        })

        test('keep their package in the form after a reload', async ({ page }) => {
            await page.route('**/delivery/calc', route => route.fulfill({ status: 201, json: calculated }))
            await calculateAndComeBack(page)

            await page.reload()

            // Cities and tariffs come back from localStorage, and so does the package they were calculated for.
            await expect(page.getByRole('button', { name: 'Короб M' })).toBeVisible()
            await expect(page.getByRole('button', { name: 'Выберите размер' })).toHaveCount(0)
            await expect(page.getByRole('button', { name: 'Рассчитать' })).toBeEnabled()
            await page.goto('/deliverymethod')
            await expect(page).toHaveURL('/deliverymethod')
        })
    })
})
