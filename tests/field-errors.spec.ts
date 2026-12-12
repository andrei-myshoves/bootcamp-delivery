import { test, expect, type Page } from '@playwright/test'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const person = { lastName: 'Иванов', firstName: 'Иван', middleName: '', phone: '+7 999 123 45 67' }
const address = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }

/** Steps 2–5: every earlier step is filled, the step's own form is empty. */
const steps = [
    {
        path: '/recipient',
        nextPath: '/sender',
        draft: {},
        fixed: { label: 'Фамилия', value: 'Климов', error: 'Заполните фамилию' },
        rest: [
            { label: 'Имя', value: 'Алексей', error: 'Заполните имя' },
            { label: 'Телефон', value: '+7 999 999 99 99', error: 'Заполните телефон' },
        ],
    },
    {
        path: '/sender',
        nextPath: '/pickup-address',
        draft: { recipient: person },
        fixed: { label: 'Фамилия', value: 'Иванов', error: 'Заполните фамилию' },
        rest: [
            { label: 'Имя', value: 'Иван', error: 'Заполните имя' },
            { label: 'Телефон', value: '+7 999 123 45 67', error: 'Заполните телефон' },
        ],
    },
    {
        path: '/pickup-address',
        nextPath: '/delivery-address',
        draft: { recipient: person, sender: person },
        fixed: { label: 'Улица', value: 'Новорогожская', error: 'Заполните улицу' },
        rest: [
            { label: 'Дом', value: '24', error: 'Заполните дом' },
            { label: 'Квартира', value: '17', error: 'Заполните квартиру' },
        ],
    },
    {
        path: '/delivery-address',
        nextPath: '/delivery-payment',
        draft: { recipient: person, sender: person, pickupAddress: address },
        fixed: { label: 'Улица', value: 'Евдокима Огнева', error: 'Заполните улицу' },
        rest: [
            { label: 'Дом', value: '19', error: 'Заполните дом' },
            { label: 'Квартира', value: '40', error: 'Заполните квартиру' },
        ],
    },
]

const viewports = [
    { name: 'desktop', size: { width: 1440, height: 900 } },
    { name: 'mobile', size: { width: 375, height: 667 } },
]

const seed = async (page: Page, draft: Record<string, unknown>) => {
    await page.goto('/')
    await page.evaluate(values => {
        localStorage.clear()

        for (const [key, value] of Object.entries(values)) {
            localStorage.setItem(key, JSON.stringify(value))
        }
    }, draft)
}

const continueButton = (page: Page) => page.getByRole('button', { name: 'Продолжить', exact: true })
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })

for (const { name, size } of viewports) {
    test.describe(`Field errors follow the edited field (${name})`, () => {
        test.use({ viewport: size })

        for (const { path, nextPath, draft, fixed, rest } of steps) {
            test(`${path}: a fixed field loses its error, the others keep theirs until fixed`, async ({ page }) => {
                await seed(page, {
                    calculatedPackageId: 'envelope',
                    deliveryOptions: [expressOption],
                    selectedDeliveryOption: expressOption,
                    ...draft,
                })
                await page.goto(path)
                await expect(continueButton(page)).toBeVisible()

                await continueButton(page).click()
                for (const { error } of [fixed, ...rest]) {
                    await expect(page.getByText(error)).toBeVisible()
                }

                await field(page, fixed.label).fill(fixed.value)

                await expect(page.getByText(fixed.error)).toHaveCount(0)
                for (const { error } of rest) {
                    await expect(page.getByText(error)).toBeVisible()
                }

                // Broken again, the field shows its error again without another «Продолжить».
                await field(page, fixed.label).fill('')
                await expect(page.getByText(fixed.error)).toBeVisible()
                await field(page, fixed.label).fill(fixed.value)

                const overflow = await page.evaluate(
                    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
                )
                expect(overflow).toBe(0)

                await continueButton(page).click()
                await expect(page).toHaveURL(path)
                for (const { error } of rest) {
                    await expect(page.getByText(error)).toBeVisible()
                }

                for (const { label, value } of rest) {
                    await field(page, label).fill(value)
                }
                await continueButton(page).click()

                await expect(page).toHaveURL(nextPath)
            })
        }
    })
}
