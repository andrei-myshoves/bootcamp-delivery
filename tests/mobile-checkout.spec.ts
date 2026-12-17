import { test, expect, type Locator, type Page } from '@playwright/test'

const expressOption = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const person = { lastName: 'Иванов', firstName: 'Иван', middleName: '', phone: '+7 999 123 45 67' }
const address = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }

/** Every step is reachable, and its own form is empty so «Продолжить» shows the validation errors. */
const draftFor: Record<string, Record<string, unknown>> = {
    '/recipient': {},
    '/sender': { recipient: person },
    '/pickup-address': { recipient: person, sender: person },
    '/delivery-address': { recipient: person, sender: person, pickupAddress: address },
}

const mobileViewports = [
    { name: '390px', size: { width: 390, height: 844 } },
    { name: '375px', size: { width: 375, height: 667 } },
    { name: '320px', size: { width: 320, height: 568 } },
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
/** The fixed «Итого» panel of the checkout steps. */
const footerPanel = (page: Page) => page.locator('footer').filter({ hasText: 'Итого:' })

const bottomOf = async (locator: Locator) => {
    const box = await locator.boundingBox()

    if (!box) {
        throw new Error('The element is not rendered')
    }

    return box.y + box.height
}

const topOf = async (locator: Locator) => {
    const box = await locator.boundingBox()

    if (!box) {
        throw new Error('The element is not rendered')
    }

    return box.y
}

/** Whether a tap in the middle of the element reaches it, i.e. nothing (the footer) lies on top of it. */
const isOnTop = (locator: Locator) =>
    locator.evaluate(element => {
        const { left, top, width, height } = element.getBoundingClientRect()
        const hit = document.elementFromPoint(left + width / 2, top + height / 2)

        return hit !== null && element.contains(hit)
    })

const scrollToEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))

for (const { name, size } of mobileViewports) {
    test.describe(`Mobile checkout form at ${name}`, () => {
        test.use({ viewport: size, hasTouch: true, isMobile: true })

        for (const [path, draft] of Object.entries(draftFor)) {
            test(`${path}: «Продолжить» stays above the footer after validation errors`, async ({ page }) => {
                await seed(page, {
                    calculatedPackageId: 'envelope',
                    deliveryOptions: [expressOption],
                    selectedDeliveryOption: expressOption,
                    ...draft,
                })
                await page.goto(path)
                await expect(page).toHaveURL(path)
                // The route chunk loads lazily: wait for the step itself before scrolling or measuring.
                await expect(continueButton(page)).toBeVisible()

                await scrollToEnd(page)
                await continueButton(page).click()
                await expect(page.getByText(/^Заполните/).first()).toBeVisible()
                await expect(page).toHaveURL(path)

                // The form grew; the page still scrolls far enough for the button to clear the panel.
                await scrollToEnd(page)
                await expect(footerPanel(page)).toBeVisible()
                expect(await bottomOf(continueButton(page))).toBeLessThanOrEqual(await topOf(footerPanel(page)))
                expect(await isOnTop(continueButton(page))).toBe(true)

                const overflow = await page.evaluate(
                    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
                )
                expect(overflow).toBe(0)

                // A second press still reaches the button and validates again.
                await continueButton(page).click()
                await expect(page).toHaveURL(path)
            })
        }

        test('/delivery-payment: «Продолжить» stays above the footer', async ({ page }) => {
            await seed(page, {
                calculatedPackageId: 'envelope',
                deliveryOptions: [expressOption],
                selectedDeliveryOption: expressOption,
                ...draftFor['/delivery-address'],
                deliveryAddress: address,
            })
            await page.goto('/delivery-payment')
            await expect(page).toHaveURL('/delivery-payment')
            await expect(continueButton(page)).toBeVisible()

            await scrollToEnd(page)

            expect(await bottomOf(continueButton(page))).toBeLessThanOrEqual(await topOf(footerPanel(page)))
            expect(await isOnTop(continueButton(page))).toBe(true)
        })

        test('every checkout field uses 20px text, so focusing it does not zoom the page', async ({ page }) => {
            await seed(page, {
                calculatedPackageId: 'envelope',
                deliveryOptions: [expressOption],
                selectedDeliveryOption: expressOption,
                ...draftFor['/delivery-address'],
            })

            for (const path of Object.keys(draftFor)) {
                await page.goto(path)
                const inputs = page.locator('main').getByRole('textbox')
                await expect(inputs.first()).toBeVisible()

                for (const input of await inputs.all()) {
                    await expect(input).toHaveCSS('font-size', '20px')
                }
            }
        })

        test('typing keeps the panel in place, and «Продолжить» works while a field is still focused', async ({
            page,
        }) => {
            await seed(page, {
                calculatedPackageId: 'envelope',
                deliveryOptions: [expressOption],
                selectedDeliveryOption: expressOption,
                recipient: { ...person, phone: '' },
            })
            await page.goto('/recipient')
            const phone = page.getByLabel('Телефон')

            // Errors first, so the form is at its tallest.
            await continueButton(page).tap()
            await expect(page.getByText('Заполните телефон')).toBeVisible()

            await phone.tap()
            await page.keyboard.type('+7 999 123 45 67')
            await expect(phone).toBeFocused()
            await expect(phone).toHaveValue('+7 999 123 45 67')
            // The panel never hides on focus: a tap on «Продолжить» cannot land on a panel that reappears on blur.
            await expect(footerPanel(page)).toBeVisible()
            expect(await isOnTop(phone)).toBe(true)

            await continueButton(page).tap()

            await expect(page).toHaveURL('/sender')
            await expect(page.getByRole('heading', { level: 1, name: 'Отправитель' })).toBeVisible()
            await expect(footerPanel(page)).toBeVisible()
        })

        test('a field reached with Tab is scrolled above the panel, not behind it', async ({ page }) => {
            await seed(page, {
                calculatedPackageId: 'envelope',
                deliveryOptions: [expressOption],
                selectedDeliveryOption: expressOption,
            })
            await page.goto('/recipient')
            await continueButton(page).tap()
            await expect(page.getByText('Заполните телефон')).toBeVisible()
            await page.evaluate(() => window.scrollTo(0, 0))

            await page.getByLabel('Фамилия').focus()

            for (const label of ['Имя', 'Отчество', 'Телефон']) {
                await page.keyboard.press('Tab')
                const field = page.getByLabel(label, { exact: true })

                await expect(field).toBeFocused()
                expect(await bottomOf(field)).toBeLessThanOrEqual(await topOf(footerPanel(page)))
                expect(await isOnTop(field)).toBe(true)
            }
        })
    })
}

test.describe('Desktop checkout is unchanged', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('fields keep 14px text, the layout keeps its padding and there is no mobile panel', async ({ page }) => {
        await seed(page, {
            calculatedPackageId: 'envelope',
            deliveryOptions: [expressOption],
            selectedDeliveryOption: expressOption,
        })
        await page.goto('/recipient')

        for (const input of await page.locator('main').getByRole('textbox').all()) {
            await expect(input).toHaveCSS('font-size', '14px')
        }

        await expect(page.locator('main').locator('..')).toHaveCSS('padding-bottom', '96px')
        await expect(footerPanel(page)).toBeHidden()
    })

    test('the track parcel field on the calculator keeps its 24px text', async ({ page }) => {
        await page.goto('/')

        await expect(page.getByPlaceholder('Номер заказа').first()).toHaveCSS('font-size', '24px')
    })
})

test.describe('A hardware keyboard on a narrow screen', () => {
    test.use({ viewport: { width: 800, height: 600 } })

    test('focusing a field keeps the panel, the field and «Продолжить» reachable', async ({ page }) => {
        await seed(page, {
            calculatedPackageId: 'envelope',
            deliveryOptions: [expressOption],
            selectedDeliveryOption: expressOption,
            recipient: { ...person, phone: '' },
        })
        await page.goto('/recipient')

        await page.getByLabel('Телефон').click()
        await page.keyboard.type('+7 999 123 45 67')

        await expect(footerPanel(page)).toBeVisible()
        await page.keyboard.press('Tab')
        await expect(continueButton(page)).toBeFocused()
        expect(await bottomOf(continueButton(page))).toBeLessThanOrEqual(await topOf(footerPanel(page)))

        await page.keyboard.press('Enter')

        await expect(page).toHaveURL('/sender')
    })
})

test('the page never limits user zoom', async ({ page }) => {
    await page.goto('/')

    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')

    expect(viewport).toContain('width=device-width')
    expect(viewport).not.toMatch(/user-scalable|maximum-scale|minimum-scale/)
})
