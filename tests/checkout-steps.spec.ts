import { test, expect, type Page } from '@playwright/test'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const person = { lastName: 'Иванов', firstName: 'Иван', middleName: '', phone: '+7 999 123 45 67' }

/** Steps 2–4 with every earlier step filled, so the route guards let them open. */
const steps = [
    { path: '/recipient', step: 2, title: 'Получатель', crumbs: ['Тип доставки', 'Получатель'] },
    { path: '/sender', step: 3, title: 'Отправитель', crumbs: ['Тип доставки', 'Получатель', 'Отправитель'] },
    {
        path: '/pickup-address',
        step: 4,
        title: 'Откуда забрать',
        crumbs: ['Тип доставки', 'Получатель', 'Отправитель', 'Откуда забрать'],
    },
]

const seed = async (page: Page) => {
    await page.goto('/')
    await page.evaluate(
        values => {
            localStorage.clear()

            for (const [key, value] of Object.entries(values)) {
                localStorage.setItem(key, JSON.stringify(value))
            }
        },
        {
            calculatedPackageId: 'envelope',
            deliveryOptions: [expressOption],
            selectedDeliveryOption: expressOption,
            recipient: person,
            sender: person,
        }
    )
}

test.describe('Checkout steps 2–4 (desktop)', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    for (const { path, step, title, crumbs } of steps) {
        test(`${title}: breadcrumbs and progress match the other steps`, async ({ page }) => {
            await seed(page)
            await page.goto(path)
            await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()

            const breadcrumbs = page.getByRole('navigation', { name: 'Шаги оформления заказа' })
            await expect(breadcrumbs.getByRole('listitem')).toHaveText(['', ...crumbs])
            await expect(breadcrumbs.locator('[aria-current="page"]')).toHaveText(title)
            await expect(page.getByText('⌂')).toHaveCount(0)

            await expect(page.getByText(`Шаг ${step} из 7`)).toBeVisible()
            const progress = await page.locator('.bg-progress-bar').evaluate(bar => {
                const track = bar.parentElement

                return track ? bar.getBoundingClientRect().width / track.getBoundingClientRect().width : 0
            })
            expect(progress).toBeCloseTo(step / 7, 2)

            // Figma: the «Ваш заказ» card starts level with the breadcrumbs, as on steps 5 and 6.
            const crumbsBox = await breadcrumbs.boundingBox()
            const cardBox = await page.getByRole('heading', { level: 2, name: 'Ваш заказ' }).locator('..').boundingBox()
            expect(Math.abs((cardBox?.y ?? 0) - (crumbsBox?.y ?? -100))).toBeLessThanOrEqual(1)
        })
    }
})
