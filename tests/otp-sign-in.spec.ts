import { test, expect, type Page, type Route } from '@playwright/test'

const OTP_URL = '**/api/v1/auth/otp'
const SIGN_IN_URL = '**/api/v1/users/signin'
const SESSION_URL = '**/api/v1/users/session'

const TOKEN = 'e2e-session-token'
const user = { _id: '6745f0c2a1b3c4d5e6f70812', phone: '89131234567', firstname: 'Иван' }

const viewports = [
    {
        name: 'desktop',
        size: { width: 1440, height: 900 },
        codeLabel: 'Проверочный код',
        phoneButton: 'Войти',
        fontSize: '14px',
    },
    {
        name: 'mobile 390',
        size: { width: 390, height: 844 },
        codeLabel: 'Код',
        phoneButton: 'Продолжить',
        fontSize: '20px',
    },
    {
        name: 'mobile 375',
        size: { width: 375, height: 667 },
        codeLabel: 'Код',
        phoneButton: 'Продолжить',
        fontSize: '20px',
    },
    {
        name: 'mobile 320',
        size: { width: 320, height: 568 },
        codeLabel: 'Код',
        phoneButton: 'Продолжить',
        fontSize: '20px',
    },
]

interface Recorded {
    otp: unknown[]
    signIn: unknown[]
    sessionAuthorization: (string | null)[]
}

const mockAuthApi = async (
    page: Page,
    {
        otp = route => route.fulfill({ status: 201, json: { success: true, retryDelay: 120000 } }),
        signIn = route => route.fulfill({ json: { success: true, user, token: TOKEN } }),
        session = route => route.fulfill({ json: { success: true, user } }),
    }: {
        otp?: (route: Route) => Promise<void>
        signIn?: (route: Route) => Promise<void>
        session?: (route: Route) => Promise<void>
    } = {}
): Promise<Recorded> => {
    const recorded: Recorded = { otp: [], signIn: [], sessionAuthorization: [] }

    await page.route(OTP_URL, async route => {
        recorded.otp.push(route.request().postDataJSON())
        await otp(route)
    })
    await page.route(SIGN_IN_URL, async route => {
        recorded.signIn.push(route.request().postDataJSON())
        await signIn(route)
    })
    await page.route(SESSION_URL, async route => {
        recorded.sessionAuthorization.push(await route.request().headerValue('authorization'))
        await session(route)
    })

    return recorded
}

const requestCode = async (page: Page, phoneButton: string) => {
    await page.goto('/sign-in')
    await page.getByLabel('Телефон').fill('9131234567')
    await page.getByRole('button', { name: phoneButton }).click()
    await expect(page).toHaveURL('/sign-in/code')
    await expect(page.getByRole('heading', { level: 1, name: 'Проверочный код' })).toBeVisible()
}

const signInButton = (page: Page) => page.getByRole('button', { name: 'Войти', exact: true })

for (const { name, size, codeLabel, phoneButton, fontSize } of viewports) {
    test.describe(`OTP sign-in (${name})`, () => {
        test.use({ viewport: size })

        test('signs in with the code, keeps the session after a reload and opens the profile', async ({ page }) => {
            const recorded = await mockAuthApi(page)
            await requestCode(page, phoneButton)

            await expect(page.getByText(/Проверочный код отправлен на номер \+7.913.123.45.67/)).toBeVisible()
            const code = page.getByRole('textbox', { name: codeLabel, exact: true })
            await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
            await expect(code).toHaveAttribute('inputmode', 'numeric')
            await expect(code).toHaveCSS('font-size', fontSize)

            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)
            await expect(page.locator('footer')).toHaveCount(0)
            await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(0)

            await code.pressSequentially('345231')
            await signInButton(page).click()

            await expect(page).toHaveURL('/profile')
            expect(recorded.signIn).toEqual([{ phone: '89131234567', code: 345231 }])
            expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBe(TOKEN)
            await expect(page.getByText(TOKEN)).toHaveCount(0)

            await page.reload()

            await expect(page).toHaveURL('/profile')
            expect(recorded.sessionAuthorization).toEqual([`Bearer ${TOKEN}`])
        })
    })
}

test.describe('OTP sign-in errors and resend', () => {
    test.use({ viewport: { width: 375, height: 667 } })

    test('explains a wrong code, then signs in with the corrected one', async ({ page }) => {
        let isWrong = true
        const recorded = await mockAuthApi(page, {
            signIn: route =>
                isWrong
                    ? route.fulfill({ status: 400, json: { message: 'Invalid code', statusCode: 400 } })
                    : route.fulfill({ json: { success: true, user, token: TOKEN } }),
        })
        await requestCode(page, 'Продолжить')
        const code = page.getByRole('textbox', { name: 'Код', exact: true })

        await code.fill('111111')
        await signInButton(page).click()

        await expect(page.getByRole('alert')).toHaveText('Не удалось войти. Проверьте код и попробуйте ещё раз')
        await expect(page.getByText('Invalid code')).toHaveCount(0)
        await expect(page).toHaveURL('/sign-in/code')

        isWrong = false
        await code.fill('345231')
        await expect(page.getByRole('alert')).toHaveCount(0)
        await signInButton(page).click()

        await expect(page).toHaveURL('/profile')
        expect(recorded.signIn).toHaveLength(2)
    })

    test('explains a lost connection and keeps the user on the code step', async ({ page }) => {
        await mockAuthApi(page, { signIn: route => route.abort('internetdisconnected') })
        await requestCode(page, 'Продолжить')

        await page.getByRole('textbox', { name: 'Код', exact: true }).fill('345231')
        await signInButton(page).click()

        await expect(page.getByRole('alert')).toHaveText(
            'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз'
        )
        await expect(page).toHaveURL('/sign-in/code')
        expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBeNull()
    })

    test('counts down and sends a new code once the delay is over', async ({ page }) => {
        const recorded = await mockAuthApi(page, {
            otp: route => route.fulfill({ status: 201, json: { success: true, retryDelay: 2000 } }),
        })
        await requestCode(page, 'Продолжить')

        await expect(page.getByText(/Отправить код повторно через [12] сек/)).toBeVisible()
        const resend = page.getByRole('button', { name: 'Отправить код повторно' })
        await expect(resend).toBeVisible({ timeout: 5000 })

        await resend.click()

        await expect(page.getByText(/Отправить код повторно через [12] сек/)).toBeVisible()
        expect(recorded.otp).toEqual([{ phone: '89131234567' }, { phone: '89131234567' }])
    })

    test('signs in with a Polish number typed with +48', async ({ page }) => {
        const recorded = await mockAuthApi(page, {
            signIn: route =>
                route.fulfill({ json: { success: true, user: { ...user, phone: '+48512345678' }, token: TOKEN } }),
        })
        await page.goto('/sign-in')
        const phone = page.getByLabel('Телефон')

        await phone.pressSequentially('+48512345678')
        await expect(phone).toHaveValue('+48 512 345 678')
        await page.getByRole('button', { name: 'Продолжить' }).click()

        await expect(page).toHaveURL('/sign-in/code')
        await expect(page.getByText(/Проверочный код отправлен на номер \+48.512.345.678/)).toBeVisible()
        await page.getByRole('textbox', { name: 'Код', exact: true }).fill('345231')
        await signInButton(page).click()

        await expect(page).toHaveURL('/profile')
        expect(recorded.otp).toEqual([{ phone: '+48512345678' }])
        expect(recorded.signIn).toEqual([{ phone: '+48512345678', code: 345231 }])
    })

    test('returns to the phone step to change the number', async ({ page }) => {
        await mockAuthApi(page)
        await requestCode(page, 'Продолжить')

        await page.getByRole('button', { name: 'Назад' }).click()

        await expect(page).toHaveURL('/sign-in')
        await expect(page.getByLabel('Телефон')).toHaveValue('+7 913 123 45 67')
    })
})

test.describe('Session on direct visits', () => {
    test('without a token the profile opens the sign-in and no session is requested', async ({ page }) => {
        const recorded = await mockAuthApi(page)

        await page.goto('/profile')

        await expect(page).toHaveURL('/sign-in')
        expect(recorded.sessionAuthorization).toEqual([])
    })

    test('a token the server rejects is dropped and the profile opens the sign-in', async ({ page }) => {
        const recorded = await mockAuthApi(page, {
            session: route => route.fulfill({ status: 401, json: { message: 'Unauthorized', statusCode: 401 } }),
        })
        await page.goto('/')
        await page.evaluate(() => localStorage.setItem('sessionToken', 'expired-token'))

        await page.goto('/profile')

        await expect(page).toHaveURL('/sign-in')
        expect(recorded.sessionAuthorization).toEqual(['Bearer expired-token'])
        expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBeNull()
    })

    test('a valid session opens the profile and skips the sign-in', async ({ page }) => {
        await mockAuthApi(page)
        await page.goto('/')
        await page.evaluate(token => localStorage.setItem('sessionToken', token), TOKEN)

        await page.goto('/profile')
        await expect(page).toHaveURL('/profile')

        await page.goto('/sign-in')
        await expect(page).toHaveURL('/profile')
    })

    test('the code step without a requested code opens the phone step', async ({ page }) => {
        await mockAuthApi(page)

        await page.goto('/sign-in/code')

        await expect(page).toHaveURL('/sign-in')
    })
})
