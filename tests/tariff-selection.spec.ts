import { test, expect, type Page } from '@playwright/test'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const standardOption = { id: 'default', price: 32500, days: 5, name: 'Обычная доставка', type: 'default' }

const viewports = [
    { name: 'desktop', size: { width: 1440, height: 900 } },
    { name: 'mobile', size: { width: 360, height: 740 } },
    { name: 'narrow mobile', size: { width: 320, height: 568 } },
]

/** A calculation result without a chosen tariff; no request reaches the real API. */
const seedTariffs = async (page: Page, draft: Record<string, unknown>) => {
    await page.goto('/')
    await page.evaluate(values => {
        localStorage.clear()

        for (const [key, value] of Object.entries(values)) {
            localStorage.setItem(key, JSON.stringify(value))
        }
    }, draft)
}

const tariffList = (page: Page) => page.getByRole('list', { name: 'Тарифы доставки' })
const tariff = (page: Page, name: string) => tariffList(page).getByRole('button', { name: new RegExp(`^${name},`) })
const savedChoice = (page: Page) => page.evaluate(() => localStorage.getItem('selectedDeliveryOption'))

for (const { name, size } of viewports) {
    test.describe(`Tariff selection (${name})`, () => {
        test.use({ viewport: size })

        test.beforeEach(async ({ page }) => {
            await seedTariffs(page, {
                calculatedPackageId: 'envelope',
                deliveryOptions: [standardOption, expressOption],
            })
        })

        test('one press on a tariff chooses it and opens the next step', async ({ page }) => {
            await page.goto('/deliverymethod')

            await expect(tariffList(page).getByRole('button')).toHaveCount(2)
            await expect(page.getByRole('button', { name: 'Продолжить' })).toHaveCount(0)

            await tariff(page, 'Обычная доставка').click()

            await expect(page).toHaveURL('/recipient')
            await expect(page.getByRole('heading', { level: 1, name: 'Получатель' })).toBeVisible()
            expect(JSON.parse((await savedChoice(page)) ?? 'null')).toEqual(standardOption)
        })

        test('marks the chosen tariff on the way back and lets the user pick another one', async ({ page }) => {
            await page.goto('/deliverymethod')
            await tariff(page, 'Экспресс-доставка').click()
            await expect(page).toHaveURL('/recipient')

            await page.goBack()
            await expect(page).toHaveURL('/deliverymethod')
            await expect(tariff(page, 'Экспресс-доставка')).toHaveAccessibleName(/, выбран$/)
            await expect(tariff(page, 'Экспресс-доставка').getByText('Выбран')).toBeVisible()
            await expect(tariff(page, 'Обычная доставка')).not.toHaveAccessibleName(/выбран/)

            await tariff(page, 'Обычная доставка').click()

            await expect(page).toHaveURL('/recipient')
            expect(JSON.parse((await savedChoice(page)) ?? 'null')).toEqual(standardOption)
        })

        test('fits the screen: no horizontal scroll, cards full width and easy to press', async ({ page }) => {
            await page.goto('/deliverymethod')
            await expect(tariffList(page)).toBeVisible()

            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)

            for (const button of await tariffList(page).getByRole('button').all()) {
                const box = await button.boundingBox()

                expect(box?.height).toBeGreaterThanOrEqual(44)
                expect(box?.width).toBeGreaterThanOrEqual(Math.min(size.width - 64, 600))
            }
        })
    })
}

test.describe('Tariff selection from the keyboard', () => {
    test('a tariff is reached with Tab and chosen with Enter', async ({ page }) => {
        await seedTariffs(page, { calculatedPackageId: 'envelope', deliveryOptions: [expressOption] })
        await page.goto('/deliverymethod')

        const express = tariff(page, 'Экспресс-доставка')

        for (
            let presses = 0;
            presses < 15 && !(await express.evaluate(el => el === document.activeElement));
            presses++
        ) {
            await page.keyboard.press('Tab')
        }

        await expect(express).toBeFocused()
        await page.keyboard.press('Enter')

        await expect(page).toHaveURL('/recipient')
    })
})

test.describe('A saved chosen tariff that is not in the saved tariffs', () => {
    test('is dropped on load, so the next step stays closed until a tariff is chosen again', async ({ page }) => {
        await seedTariffs(page, {
            calculatedPackageId: 'envelope',
            deliveryOptions: [standardOption],
            selectedDeliveryOption: expressOption,
        })

        await page.goto('/recipient')

        await expect(page).toHaveURL('/deliverymethod')
        await expect(page.getByText('Выбран')).toHaveCount(0)

        await tariff(page, 'Обычная доставка').click()

        await expect(page).toHaveURL('/recipient')
    })
})
