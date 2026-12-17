import { test, expect, type Page } from '@playwright/test'

/** The order request is answered here (page.route), so no request reaches the real API and no order is created. */
const ORDER_URL = '**/api/v1/delivery/order'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }

/** A draft filled up to the «Откуда забрать» step; the sender has no middle name, which is optional. */
const draftBeforeAddresses: Record<string, unknown> = {
    calculatedPackageId: 'envelope',
    deliveryOptions: [expressOption],
    selectedDeliveryOption: expressOption,
    recipient: { lastName: 'Климов', firstName: 'Алексей', middleName: 'Алексеевич', phone: '+7 999 999 99 99' },
    sender: { lastName: 'Jean-Pierre', firstName: 'Smith', middleName: '', phone: '+7 (999) 123-45-67' },
}

const seed = async (page: Page, draft: Record<string, unknown>) => {
    await page.goto('/')
    await page.evaluate(values => {
        localStorage.clear()

        for (const [key, value] of Object.entries(values)) {
            localStorage.setItem(key, JSON.stringify(value))
        }
    }, draft)
}

const fillAddress = async (page: Page, house: string, apartment: string) => {
    await page.getByLabel('Улица').fill('Новорогожская')
    await page.getByLabel('Дом').fill(house)
    await page.getByLabel('Квартира').fill(apartment)
}

const continueButton = (page: Page) => page.getByRole('button', { name: 'Продолжить', exact: true })

test.describe('Address fields of steps 4 and 5', () => {
    test.beforeEach(async ({ page }) => {
        await seed(page, draftBeforeAddresses)
    })

    test('accept the same house formats, keep them across the steps and send them as entered', async ({ page }) => {
        const orders: unknown[] = []
        await page.route(ORDER_URL, async route => {
            orders.push(route.request().postDataJSON())
            await route.fulfill({ status: 201, json: { success: true, order: { _id: 'e2e-order' } } })
        })

        await page.goto('/pickup-address')
        await fillAddress(page, '5/2', '007')
        await continueButton(page).click()
        await expect(page).toHaveURL('/delivery-address')
        await expect(page.getByRole('heading', { level: 1, name: 'Куда доставить' })).toBeVisible()

        await fillAddress(page, '1e5', '12')
        await continueButton(page).click()
        await expect(page.getByText('Укажите номер дома, например 12, 12А или 5/2')).toBeVisible()
        await expect(page).toHaveURL('/delivery-address')

        await page.getByLabel('Дом').fill('10 корпус 1')
        await continueButton(page).click()
        await expect(page).toHaveURL('/delivery-payment')
        await expect(page.getByRole('heading', { level: 1, name: 'Оплата доставки' })).toBeVisible()

        await page.getByRole('button', { name: 'Назад' }).click()
        await expect(page.getByRole('heading', { level: 1, name: 'Куда доставить' })).toBeVisible()
        await expect(page.getByLabel('Дом')).toHaveValue('10 корпус 1')
        await page.getByRole('button', { name: 'Назад' }).click()
        await expect(page.getByRole('heading', { level: 1, name: 'Откуда забрать' })).toBeVisible()
        await expect(page.getByLabel('Дом')).toHaveValue('5/2')
        await expect(page.getByLabel('Квартира')).toHaveValue('007')

        await page.goto('/order-review')
        await continueButton(page).click()
        await expect(page).toHaveURL('/order-success')

        expect(orders).toHaveLength(1)
        expect(orders[0]).toMatchObject({
            senderAddress: { house: '5/2', apartment: '007' },
            receiverAddress: { house: '10 корпус 1', apartment: '12' },
            sender: { lastname: 'Jean-Pierre', firstname: 'Smith', phone: '+7 (999) 123-45-67' },
        })
        expect(orders[0]).not.toHaveProperty('sender.middlename')
    })

    test('let only digits into the apartment', async ({ page }) => {
        await page.goto('/pickup-address')

        await page.getByLabel('Квартира').pressSequentially('-1e3,5А')

        await expect(page.getByLabel('Квартира')).toHaveValue('135')
    })

    test('do not let stored invalid data reach the order review', async ({ page }) => {
        await seed(page, {
            ...draftBeforeAddresses,
            pickupAddress: { street: 'Новорогожская', house: '-24', apartment: '17', courierNote: '' },
            deliveryAddress: { street: 'Евдокима Огнева', house: '19', apartment: '40', courierNote: '' },
        })

        await page.goto('/order-review')

        await expect(page).toHaveURL('/pickup-address')
    })
})
