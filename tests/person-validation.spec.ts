import { test, expect, type Page } from '@playwright/test'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }

/** A draft with a chosen tariff, so the «Получатель» step opens; no request reaches the real API. */
const draftBeforePersons: Record<string, unknown> = {
    calculatedPackageId: 'envelope',
    deliveryOptions: [expressOption],
    selectedDeliveryOption: expressOption,
}

const NAME_ERROR =
    'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'

const continueButton = (page: Page) => page.getByRole('button', { name: 'Продолжить', exact: true })

/** Inserts the text the way a paste does: in one go, without key presses. */
const pasteInto = async (page: Page, label: string, text: string) => {
    await page.getByLabel(label, { exact: true }).fill('')
    await page.getByLabel(label, { exact: true }).focus()
    await page.keyboard.insertText(text)
}

test.describe('Names of the recipient and the sender', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/')
        await page.evaluate(values => {
            localStorage.clear()

            for (const [key, value] of Object.entries(values)) {
                localStorage.setItem(key, JSON.stringify(value))
            }
        }, draftBeforePersons)
    })

    test('follow the same rules on both steps and keep valid values across the steps', async ({ page }) => {
        await page.goto('/recipient')
        await pasteInto(page, 'Фамилия', 'Иванов-Петров')
        await pasteInto(page, 'Имя', 'Андрей123')
        await pasteInto(page, 'Телефон', '+7 999 999 99 99')
        await continueButton(page).click()

        await expect(page.getByText(NAME_ERROR)).toBeVisible()
        await expect(page.getByLabel('Имя', { exact: true })).toHaveValue('Андрей123')
        await expect(page).toHaveURL('/recipient')

        await pasteInto(page, 'Имя', 'Анна Мария')
        await continueButton(page).click()
        await expect(page).toHaveURL('/sender')
        await expect(page.getByRole('heading', { level: 1, name: 'Отправитель' })).toBeVisible()

        await pasteInto(page, 'Фамилия', 'Андрей123')
        await pasteInto(page, 'Имя', 'Jean-Pierre')
        await pasteInto(page, 'Телефон', '+7 999 123 45 67')
        await continueButton(page).click()

        await expect(page.getByText(NAME_ERROR)).toBeVisible()
        await expect(page).toHaveURL('/sender')

        await pasteInto(page, 'Фамилия', 'Ёлкин')
        await continueButton(page).click()
        await expect(page).toHaveURL('/pickup-address')
        await expect(page.getByRole('heading', { level: 1, name: 'Откуда забрать' })).toBeVisible()

        await page.getByRole('button', { name: 'Назад' }).click()
        await expect(page.getByRole('heading', { level: 1, name: 'Отправитель' })).toBeVisible()
        await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Ёлкин')
        await expect(page.getByLabel('Отчество', { exact: true })).toHaveValue('')

        await page.getByRole('button', { name: 'Назад' }).click()
        await expect(page.getByRole('heading', { level: 1, name: 'Получатель' })).toBeVisible()
        await expect(page.getByLabel('Имя', { exact: true })).toHaveValue('Анна Мария')
    })

    test('do not let a stored invalid name past the step', async ({ page }) => {
        await page.evaluate(() => {
            localStorage.setItem(
                'recipient',
                JSON.stringify({ lastName: 'Мастер 248', firstName: 'Иван', middleName: '', phone: '+7 999 999 99 99' })
            )
        })

        await page.goto('/sender')

        await expect(page).toHaveURL('/recipient')
    })

    test('reject a name that mixes Cyrillic and Latin letters', async ({ page }) => {
        await page.goto('/recipient')
        // «Ивaнов» with a Latin «a»: it looks right, so only the alphabet check catches it.
        await pasteInto(page, 'Фамилия', 'Ивaнов')
        await pasteInto(page, 'Имя', 'Иван')
        await pasteInto(page, 'Телефон', '+7 999 999 99 99')
        await continueButton(page).click()

        await expect(page.getByText(NAME_ERROR)).toBeVisible()
        await expect(page).toHaveURL('/recipient')
    })
})

test.describe('Damaged localStorage', () => {
    test('a broken saved recipient sends the user back to fill it in, without breaking the app', async ({ page }) => {
        const errors: string[] = []
        page.on('pageerror', error => errors.push(error.message))

        await page.goto('/')
        await page.evaluate(
            values => {
                localStorage.clear()

                for (const [key, value] of Object.entries(values)) {
                    localStorage.setItem(key, value)
                }
            },
            {
                ...Object.fromEntries(
                    Object.entries(draftBeforePersons).map(([key, value]) => [key, JSON.stringify(value)])
                ),
                recipient: '{"lastName": 123, "firstName": ',
                sender: JSON.stringify({
                    lastName: 'Smith',
                    firstName: 'John',
                    middleName: '',
                    phone: '+7 999 123 45 67',
                }),
            }
        )

        await page.goto('/sender')

        await expect(page).toHaveURL('/recipient')
        await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('')

        await pasteInto(page, 'Фамилия', 'Климов')
        await pasteInto(page, 'Имя', 'Алексей')
        await pasteInto(page, 'Телефон', '+7 999 999 99 99')
        await continueButton(page).click()

        await expect(page).toHaveURL('/sender')
        await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Smith')
        expect(errors).toEqual([])
    })

    test('broken JSON in a saved city still opens the calculator', async ({ page }) => {
        const errors: string[] = []
        page.on('pageerror', error => errors.push(error.message))

        await page.goto('/')
        await page.evaluate(() => {
            localStorage.setItem('fromCity', '{broken')
            localStorage.setItem('deliveryOptions', '[{"id":')
        })
        await page.reload()

        await expect(page.getByRole('heading', { name: 'Рассчитать доставку' }).first()).toBeVisible()
        expect(errors).toEqual([])
    })
})
