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
        await page.evaluate(([from, to]) => {
            localStorage.setItem('fromCity', JSON.stringify(from))
            localStorage.setItem('toCity', JSON.stringify(to))
        }, cities.points)
        await page.reload()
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

test.describe('Cities from the backend', () => {
    const answerPackages = (page: Page) =>
        page.route('**/delivery/package/types', route => route.fulfill({ json: packages }))

    test('shows no chosen city and sends no calculation before the cities are chosen', async ({ page }) => {
        const calcRequests: string[] = []
        page.on('request', request => {
            if (request.url().endsWith('/delivery/calc')) calcRequests.push(request.url())
        })
        await page.route('**/delivery/points', route => route.fulfill({ json: cities }))
        await answerPackages(page)
        await page.goto('/')

        const calculator = page.locator('div:visible', {
            has: page.getByRole('heading', { name: 'Рассчитать доставку' }),
        })
        const triggers = page.locator('[data-testid="city-select-trigger"]:visible')
        await expect(triggers.first()).toContainText('Выберите город')
        await expect(triggers.nth(1)).toContainText('Выберите город')

        await page.getByRole('button', { name: 'Выберите размер' }).locator('visible=true').first().click()
        await page
            .getByRole('button', { name: /Короб S/ })
            .first()
            .click()

        const calculate = calculator.getByRole('button', { name: 'Рассчитать' }).locator('visible=true').first()
        await expect(calculate).toBeDisabled()

        await page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first().click()
        await page.getByRole('button', { name: 'Новосибирск' }).locator('visible=true').nth(1).click()

        await expect(triggers.first()).toContainText('Санкт-Петербург')
        await expect(triggers.nth(1)).toContainText('Новосибирск')
        await expect(calculate).toBeEnabled()
        expect(calcRequests).toEqual([])
    })

    test('reports a city list that cannot be loaded and loads it with «Повторить»', async ({ page }) => {
        let isAvailable = false
        await page.route('**/delivery/points', route =>
            isAvailable ? route.fulfill({ json: cities }) : route.fulfill({ status: 503, json: {} })
        )
        await answerPackages(page)
        await page.goto('/')

        const alert = page.getByRole('alert').locator('visible=true')
        await expect(alert).toHaveText('Не удалось загрузить список городов')

        isAvailable = true
        await page.getByRole('button', { name: 'Повторить' }).locator('visible=true').click()

        await expect(alert).toHaveCount(0)
        await expect(
            page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first()
        ).toBeVisible()
    })

    test('loads the city list once and does not request it again when the user comes back', async ({ page }) => {
        let pointRequests = 0
        await page.route('**/delivery/points', route => {
            pointRequests += 1

            return route.fulfill({ json: cities })
        })
        await answerPackages(page)
        await page.goto('/')
        await expect(
            page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first()
        ).toBeVisible()

        await page.getByRole('link', { name: 'Профиль' }).click()
        await expect(page).toHaveURL('/sign-in')
        await page.goBack()

        await expect(page).toHaveURL('/')
        await expect(
            page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first()
        ).toBeVisible()
        expect(pointRequests).toBe(1)
    })

    test('calculates with the coordinates of the loaded point, not of a stale saved one', async ({ page }) => {
        const [moscow, stPetersburg] = cities.points
        await page.route('**/delivery/points', route => route.fulfill({ json: cities }))
        await answerPackages(page)
        await page.route('**/delivery/calc', route =>
            route.fulfill({
                json: {
                    success: true,
                    options: [{ id: 'express', price: 78000, days: 1, name: 'Экспресс', type: 'express' }],
                },
            })
        )
        await page.goto('/')
        await page.evaluate(
            ([from, to]) => {
                localStorage.setItem('fromCity', JSON.stringify({ ...from, latitude: 0, longitude: 0 }))
                localStorage.setItem('toCity', JSON.stringify(to))
            },
            [moscow, stPetersburg]
        )
        await page.reload()

        await page.getByRole('button', { name: 'Выберите размер' }).locator('visible=true').first().click()
        await page
            .getByRole('button', { name: /Короб S/ })
            .first()
            .click()
        const calcRequest = page.waitForRequest('**/delivery/calc')
        await page.getByRole('button', { name: 'Рассчитать' }).locator('visible=true').first().click()

        expect((await calcRequest).postDataJSON()).toMatchObject({
            senderPoint: { latitude: moscow.latitude, longitude: moscow.longitude },
            receiverPoint: { latitude: stPetersburg.latitude, longitude: stPetersburg.longitude },
        })
        await expect(page).toHaveURL('/deliverymethod')
    })
})
