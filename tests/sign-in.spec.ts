import { test, expect, type Page, type Route } from '@playwright/test'

/** The OTP request is answered here (page.route), so no code is ever sent to a real phone. */
const OTP_URL = '**/api/v1/auth/otp'

const viewports = [
    { name: 'desktop', size: { width: 1440, height: 900 }, button: 'Войти' },
    { name: 'mobile 390', size: { width: 390, height: 844 }, button: 'Продолжить' },
    { name: 'mobile 375', size: { width: 375, height: 667 }, button: 'Продолжить' },
    { name: 'mobile 320', size: { width: 320, height: 568 }, button: 'Продолжить' },
]

const codeSent = (route: Route) => route.fulfill({ status: 201, json: { success: true, retryDelay: 120000 } })

/** Answers the OTP request with `respond` and records every request body. */
const mockOtpApi = async (page: Page, respond: (route: Route) => Promise<void>) => {
    const bodies: unknown[] = []

    await page.route(OTP_URL, async route => {
        bodies.push(route.request().postDataJSON())
        await respond(route)
    })

    return bodies
}

const phoneField = (page: Page) => page.getByLabel('Телефон')

for (const { name, size, button } of viewports) {
    test.describe(`Sign-in screen (${name})`, () => {
        test.use({ viewport: size })

        const submit = (page: Page) => page.getByRole('button', { name: button })

        test('requests a code for the typed number', async ({ page }) => {
            const bodies = await mockOtpApi(page, codeSent)
            await page.goto('/sign-in')

            await expect(page.getByRole('heading', { level: 1, name: 'Авторизация' })).toBeVisible()
            await expect(page.getByText('Введите номер телефона для входа в свой профиль')).toBeVisible()
            await expect(phoneField(page)).toHaveAttribute('placeholder', '+7')

            await phoneField(page).pressSequentially('89131234567')
            await expect(phoneField(page)).toHaveValue('+7 913 123 45 67')
            await submit(page).click()

            await expect(page.getByRole('status')).toContainText('Проверочный код отправлен на номер')
            expect(bodies).toEqual([{ phone: '89131234567' }])

            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)
        })

        test('rejects an incomplete number without a request', async ({ page }) => {
            const bodies = await mockOtpApi(page, codeSent)
            await page.goto('/sign-in')

            await phoneField(page).fill('913 123')
            await submit(page).click()

            await expect(page.getByText('Введите номер полностью: +7 и 10 цифр')).toBeVisible()
            expect(bodies).toEqual([])
        })
    })
}

test.describe('Sign-in screen layout', () => {
    test('desktop: centred column with the logo, no app header or tab bar (Figma)', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 })
        await page.goto('/sign-in')

        const form = page.locator('form')
        const box = await form.boundingBox()
        expect(box?.width).toBe(280)
        expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 720)).toBeLessThanOrEqual(1)

        await expect(page.getByRole('img', { name: 'Delivery' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(0)
        await expect(page.locator('footer')).toHaveCount(0)
    })

    test('desktop: every other page keeps exactly one app header', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 })

        for (const path of ['/', '/profile', '/sign-in']) {
            await page.goto(path)
            await expect(page.locator('main')).toBeVisible()

            await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(path === '/sign-in' ? 0 : 1)
        }
    })

    test('mobile: 20px text in the field, so focusing it does not zoom the page', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 })
        await page.goto('/sign-in')

        await expect(phoneField(page)).toHaveCSS('font-size', '20px')
        await expect(page.locator('footer')).toHaveCount(0)
        await expect(page.getByRole('img', { name: 'Delivery' })).toBeHidden()
    })
})

test.describe('Sign-in request states', () => {
    test.use({ viewport: { width: 375, height: 667 } })

    test('blocks the button while the code is requested, so a double tap sends one request', async ({ page }) => {
        let answer: () => void = () => {}
        const bodies = await mockOtpApi(page, route =>
            new Promise<void>(resolve => (answer = resolve)).then(() => codeSent(route))
        )
        await page.goto('/sign-in')
        await phoneField(page).fill('9131234567')

        await page.getByRole('button', { name: 'Продолжить' }).click()

        const loading = page.getByRole('button', { name: 'Отправляем код…' })
        await expect(loading).toBeDisabled()
        await expect(loading).toHaveAttribute('aria-busy', 'true')
        await loading.click({ force: true })

        answer()
        await expect(page.getByRole('status')).toBeVisible()
        expect(bodies).toHaveLength(1)
    })

    test('explains a failed request without the server text and sends again on retry', async ({ page }) => {
        let fail = true
        const bodies = await mockOtpApi(page, route =>
            fail
                ? route.fulfill({ status: 500, json: { message: 'Internal server error', statusCode: 500 } })
                : codeSent(route)
        )
        await page.goto('/sign-in')
        await phoneField(page).fill('9131234567')

        await page.getByRole('button', { name: 'Продолжить' }).click()

        await expect(page.getByRole('alert')).toHaveText('Не удалось отправить код. Попробуйте ещё раз')
        await expect(page.getByText('Internal server error')).toHaveCount(0)

        fail = false
        await page.getByRole('button', { name: 'Продолжить' }).click()

        await expect(page.getByRole('status')).toBeVisible()
        await expect(page.getByRole('alert')).toHaveCount(0)
        expect(bodies).toHaveLength(2)
    })
})
