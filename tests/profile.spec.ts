import { test, expect, type Locator, type Page, type Route } from '@playwright/test'

const SESSION_URL = '**/api/v1/users/session'
const PROFILE_URL = '**/api/v1/users/profile'
const TOKEN = 'e2e-session-token'

const user = {
    _id: '6745f0c2a1b3c4d5e6f70812',
    phone: '89131234567',
    lastname: 'Иванов',
    firstname: 'Иван',
    middlename: 'Иванович',
    email: 'ivan@example.com',
    city: 'Москва',
}

const shownValues: [string, string][] = [
    ['Фамилия', 'Иванов'],
    ['Имя', 'Иван'],
    ['Отчество', 'Иванович'],
    ['Телефон', '+7 913 123 45 67'],
    ['Email', 'ivan@example.com'],
    ['Город', 'Москва'],
]

const startSession = async (page: Page, sessionUser: object = user) => {
    const sessionRequests: (string | null)[] = []
    const profileRequests: string[] = []

    await page.route(SESSION_URL, async route => {
        sessionRequests.push(await route.request().headerValue('authorization'))
        await route.fulfill({ json: { success: true, user: sessionUser } })
    })
    await page.route(PROFILE_URL, async route => {
        profileRequests.push(route.request().method())
        await route.abort()
    })
    await page.addInitScript(token => localStorage.setItem('sessionToken', token), TOKEN)

    return { sessionRequests, profileRequests }
}

const expectProfile = async (page: Page) => {
    await expect(page).toHaveURL('/profile')
    await expect(page.getByRole('heading', { level: 1, name: 'Профиль' })).toBeVisible()

    for (const [label, value] of shownValues) {
        const field = page.getByLabel(label, { exact: true })

        await expect(field).toHaveValue(value)

        if (label === 'Телефон') {
            await expect(field).toHaveAttribute('readonly', '')
        } else {
            await expect(field).not.toHaveAttribute('readonly')
        }
    }

    await expect(page.getByRole('button', { name: 'Обновить данные' })).toBeEnabled()
    await expect(page.getByText(TOKEN)).toHaveCount(0)
}

const tabOrderFrom = async (page: Page, firstLabel: string, steps: number) => {
    await page.getByLabel(firstLabel, { exact: true }).focus()
    const order = [firstLabel]

    for (let step = 1; step < steps; step += 1) {
        await page.keyboard.press('Tab')
        order.push(
            await page.evaluate(
                () => (document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent ?? ''
            )
        )
    }

    return order
}

const expectLabelTypography = async (page: Page) => {
    await expect(page.locator('main label')).toHaveCount(6)

    for (const label of await page.locator('main label').all()) {
        await expect(label).toHaveCSS('font-size', '14px')
        await expect(label).toHaveCSS('line-height', '22px')
    }
}

const box = async (locator: Locator) => {
    const rect = await locator.boundingBox()

    if (!rect) {
        throw new Error('element is not rendered')
    }

    return rect
}

test.describe('Profile on desktop', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('the Header profile button opens the profile with the session data, and Back returns', async ({ page }) => {
        const { sessionRequests, profileRequests } = await startSession(page)
        await page.goto('/')

        await page.getByRole('link', { name: 'Профиль' }).click()

        await expectProfile(page)
        expect(sessionRequests).toEqual([`Bearer ${TOKEN}`])

        await page.getByLabel('Фамилия', { exact: true }).fill('Петров')
        await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Петров')
        expect(profileRequests).toEqual([])

        await page.goBack()
        await expect(page).toHaveURL('/')
    })

    test('the Header profile button also works from a checkout step', async ({ page }) => {
        await startSession(page)
        await page.goto('/recipient')

        await page.getByRole('link', { name: 'Профиль' }).click()

        await expectProfile(page)
    })

    test('matches the Figma desktop layout', async ({ page }) => {
        await startSession(page)
        await page.goto('/profile')
        await expectProfile(page)

        const header = await box(page.locator('header'))
        const title = await box(page.getByRole('heading', { level: 1 }))
        const lastName = await box(page.getByLabel('Фамилия', { exact: true }))
        const firstName = await box(page.getByLabel('Имя', { exact: true }))
        const phone = await box(page.getByLabel('Телефон', { exact: true }))
        const city = await box(page.getByLabel('Город', { exact: true }))
        const lastNameLabel = await box(page.getByText('Фамилия', { exact: true }))

        expect(title.y - (header.y + header.height)).toBe(48)
        expect(title.height).toBe(32)
        await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '24px')
        expect(lastNameLabel.y - (title.y + title.height)).toBe(24)
        expect(lastName.width).toBe(342)
        expect(lastName.height).toBe(40)
        expect(phone.x - (lastName.x + lastName.width)).toBe(40)
        expect(phone.y).toBe(lastName.y)
        const firstNameLabel = await box(page.getByText('Имя', { exact: true }))
        expect(firstNameLabel.y - (lastName.y + lastName.height)).toBe(16)
        expect(firstName.y - firstNameLabel.y).toBe(lastName.y - lastNameLabel.y)

        const email = await box(page.getByLabel('Email', { exact: true }))
        const middleName = await box(page.getByLabel('Отчество', { exact: true }))
        expect(firstName.x).toBe(lastName.x)
        expect(middleName.x).toBe(lastName.x)
        expect(email.x).toBe(phone.x)
        expect(city.x).toBe(phone.x)
        expect(email.y).toBe(firstName.y)
        expect(city.y).toBe(middleName.y)
        const update = await box(page.getByRole('button', { name: 'Обновить данные' }))
        expect(update.x).toBe(lastName.x)
        expect(update.y - (city.y + city.height)).toBe(24)
        expect(update.width).toBe(343)
        expect(update.height).toBe(52)
        expect(await tabOrderFrom(page, 'Фамилия', 6)).toEqual([
            'Фамилия',
            'Имя',
            'Отчество',
            'Город',
            'Телефон',
            'Email',
        ])
        expect(lastNameLabel.height).toBe(22)
        expect(lastName.y - (lastNameLabel.y + lastNameLabel.height)).toBe(4)
        await expectLabelTypography(page)
    })
})

const mobileViewports = [
    { width: 390, height: 844 },
    { width: 375, height: 667 },
    { width: 320, height: 568 },
]

for (const viewport of mobileViewports) {
    test.describe(`Profile on mobile ${viewport.width}`, () => {
        test.use({ viewport })

        test('the Footer tab opens the profile, the tab is active and nothing is hidden or scrolls sideways', async ({
            page,
        }) => {
            const { sessionRequests } = await startSession(page)
            await page.goto('/')

            await page.getByTestId('footer-tab-profile').click()

            await expectProfile(page)
            expect(sessionRequests).toEqual([`Bearer ${TOKEN}`])
            await expect(page.locator('header')).toBeHidden()
            await expect(page.getByTestId('footer-tab-profile')).toHaveClass(/text-white/)

            const labelsTopToBottom = await page.locator('label').evaluateAll(labels =>
                labels
                    .map(label => ({ text: label.textContent, top: label.getBoundingClientRect().top }))
                    .sort((a, b) => a.top - b.top)
                    .map(label => label.text)
            )
            expect(labelsTopToBottom).toEqual(['Фамилия', 'Имя', 'Отчество', 'Город', 'Телефон', 'Email'])

            const title = await box(page.getByRole('heading', { level: 1 }))
            const firstLabel = await box(page.getByText('Фамилия', { exact: true }))
            expect(firstLabel.y - (title.y + title.height)).toBe(32)
            const lastNameField = await box(page.getByLabel('Фамилия', { exact: true }))
            const firstNameLabel = await box(page.getByText('Имя', { exact: true }))
            expect(firstNameLabel.y - (lastNameField.y + lastNameField.height)).toBe(16)

            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)

            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
            const lastField = await box(page.getByLabel('Email', { exact: true }))
            const updateBox = await box(page.getByRole('button', { name: 'Обновить данные' }))
            const footerBox = await box(page.locator('footer'))
            expect(updateBox.y + updateBox.height).toBeLessThanOrEqual(footerBox.y)
            expect(updateBox.y - (lastField.y + lastField.height)).toBe(40)
            expect(updateBox.width).toBe(viewport.width - 32)
            expect(updateBox.height).toBe(52)
            expect(lastField.width).toBe(viewport.width - 32)

            await expectLabelTypography(page)
            await page.reload()
            await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Иванов')
            await page.keyboard.press('Tab')
            expect(
                await page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent)
            ).toBe('Фамилия')
            expect(await tabOrderFrom(page, 'Фамилия', 6)).toEqual(labelsTopToBottom)

            await page.goBack()
            await expect(page).toHaveURL('/')
        })
    })
}

test.describe('Signing out on desktop', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('a guest keeps the header but is not offered «Выйти»', async ({ page }) => {
        await page.goto('/')

        await expect(page.getByRole('banner')).toBeVisible()
        await expect(page.getByRole('button', { name: 'История' })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(0)
    })

    test('«Выйти» ends the session, opens the home page and the session stays ended after a reload', async ({
        page,
    }) => {
        await page.route(SESSION_URL, route => route.fulfill({ json: { success: true, user } }))
        await page.addInitScript(token => {
            if (!sessionStorage.getItem('seeded')) {
                localStorage.setItem('sessionToken', token)
                sessionStorage.setItem('seeded', '1')
            }
        }, TOKEN)

        await page.goto('/profile')
        await expectProfile(page)

        await page.getByRole('button', { name: 'Выйти' }).click()

        await expect(page).toHaveURL('/')
        await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(0)
        expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBeNull()

        await page.reload()
        await expect(page.getByRole('banner')).toBeVisible()
        await expect(page.getByRole('button', { name: 'Выйти' })).toHaveCount(0)

        await page.getByRole('link', { name: 'Профиль' }).click()
        await expect(page).toHaveURL('/sign-in')
    })
})

test.describe('Profile access', () => {
    test('without a session the profile opens the sign-in', async ({ page }) => {
        await page.goto('/profile')

        await expect(page).toHaveURL('/sign-in')
        await expect(page.getByRole('heading', { name: 'Профиль' })).toHaveCount(0)
    })

    test('a session the server rejects opens the sign-in and drops the token', async ({ page }) => {
        await page.route(SESSION_URL, route => route.fulfill({ status: 401, json: { message: 'Unauthorized' } }))
        await page.addInitScript(token => {
            if (!sessionStorage.getItem('seeded')) {
                localStorage.setItem('sessionToken', token)
                sessionStorage.setItem('seeded', '1')
            }
        }, TOKEN)

        await page.goto('/profile')

        await expect(page).toHaveURL('/sign-in')
        expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBeNull()
    })

    for (const [name, failSession] of [
        ['a server error', (route: Route) => route.fulfill({ status: 500, json: {} })],
        ['a lost connection', (route: Route) => route.abort('internetdisconnected')],
    ] as const) {
        test(`${name} while the session is checked shows a retry instead of the sign-in`, async ({ page }) => {
            let isServerDown = true
            const sessionRequests: string[] = []
            await page.route(SESSION_URL, async route => {
                sessionRequests.push(route.request().url())

                if (isServerDown) {
                    await failSession(route)

                    return
                }

                await route.fulfill({ json: { success: true, user } })
            })
            await page.addInitScript(token => localStorage.setItem('sessionToken', token), TOKEN)

            await page.goto('/profile')

            await expect(page.getByRole('alert')).toHaveText(
                'Не удалось загрузить профиль. Проверьте подключение и попробуйте ещё раз'
            )
            await expect(page).toHaveURL('/profile')
            expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBe(TOKEN)
            const requestsBeforeRetry = sessionRequests.length

            isServerDown = false
            await page.getByRole('button', { name: 'Повторить' }).click()

            await expectProfile(page)
            expect(sessionRequests).toHaveLength(requestsBeforeRetry + 1)
        })
    }

    test('shows the loading state while the session is checked, then the profile', async ({ page }) => {
        let answer: () => void = () => {}
        const answered = new Promise<void>(resolve => (answer = resolve))
        await page.route(SESSION_URL, async route => {
            await answered
            await route.fulfill({ json: { success: true, user } })
        })
        await page.addInitScript(token => localStorage.setItem('sessionToken', token), TOKEN)

        await page.goto('/profile')

        await expect(page.getByRole('status')).toHaveText('Загружаем профиль…')
        await expect(page).toHaveURL('/profile')
        answer()
        await expectProfile(page)
        await expect(page.getByRole('status')).toHaveCount(0)
    })

    test('a Polish number and missing optional data are shown as in the design', async ({ page }) => {
        await startSession(page, { _id: user._id, phone: '+48512345678' })

        await page.goto('/profile')

        await expect(page.getByLabel('Телефон', { exact: true })).toHaveValue('+48 512 345 678')
        await expect(page.getByLabel('Email', { exact: true })).toHaveValue('')
        await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('placeholder', 'Email')
        await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('')
    })
})

const savedUser = { ...user, lastname: 'Петров', email: 'petrov@example.com', city: 'Томск' }

const editProfile = async (page: Page) => {
    await page.getByLabel('Фамилия', { exact: true }).fill('  Петров ')
    await page.getByLabel('Email', { exact: true }).fill('petrov@example.com')
    await page.getByLabel('Город', { exact: true }).fill('Томск')
}

const mockProfileApi = async (page: Page, updateProfile: (route: Route) => Promise<void>) => {
    let sessionUser: object = user
    const updates: { authorization: string | null; body: unknown }[] = []

    await page.route(SESSION_URL, route => route.fulfill({ json: { success: true, user: sessionUser } }))
    await page.route(PROFILE_URL, async route => {
        updates.push({
            authorization: await route.request().headerValue('authorization'),
            body: route.request().postDataJSON(),
        })
        await updateProfile(route)
    })
    await page.addInitScript(token => {
        if (!sessionStorage.getItem('seeded')) {
            localStorage.setItem('sessionToken', token)
            sessionStorage.setItem('seeded', '1')
        }
    }, TOKEN)

    return {
        updates,
        saveOnServer: (next: object) => {
            sessionUser = next
        },
    }
}

for (const viewport of [
    { width: 1440, height: 900 },
    { width: 375, height: 667 },
]) {
    test.describe(`Profile editing at ${viewport.width}`, () => {
        test.use({ viewport })

        test('saves the trimmed changes once with the Bearer token and keeps them after a reload', async ({ page }) => {
            let release: () => void = () => {}
            const released = new Promise<void>(resolve => (release = resolve))
            const api = await mockProfileApi(page, async route => {
                await released
                api.saveOnServer(savedUser)
                await route.fulfill({ json: { success: true, user: savedUser } })
            })
            await page.goto('/profile')
            await editProfile(page)
            const update = page.getByRole('button', { name: /^(Обновить данные|Сохраняем…)$/ })

            await update.click()
            await expect(update).toBeDisabled()
            await expect(update).toHaveAttribute('aria-busy', 'true')
            await expect(update).toHaveText('Сохраняем…')
            await update.click({ force: true })
            release()

            await expect(page.getByRole('status')).toHaveText('Данные профиля обновлены')
            expect(api.updates).toEqual([
                {
                    authorization: `Bearer ${TOKEN}`,
                    body: {
                        phone: '89131234567',
                        profile: {
                            firstname: 'Иван',
                            middlename: 'Иванович',
                            lastname: 'Петров',
                            email: 'petrov@example.com',
                            city: 'Томск',
                        },
                    },
                },
            ])
            await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Петров')

            await page.reload()

            await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('Петров')
            await expect(page.getByLabel('Город', { exact: true })).toHaveValue('Томск')
            await expect(page.getByRole('status')).toHaveCount(0)
        })

        test('shows field errors under the invalid fields and sends nothing', async ({ page }) => {
            const api = await mockProfileApi(page, route => route.abort())
            await page.goto('/profile')

            await page.getByLabel('Имя', { exact: true }).fill('Ivanов')
            await page.getByLabel('Email', { exact: true }).fill('ivan@')
            await page.getByRole('button', { name: 'Обновить данные' }).click()

            await expect(page.getByLabel('Имя', { exact: true })).toHaveAttribute('aria-invalid', 'true')
            await expect(page.getByLabel('Email', { exact: true })).toHaveAccessibleDescription(
                'Введите email в формате name@example.com'
            )
            expect(api.updates).toEqual([])
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)
        })

        if (viewport.width === 1440) {
            test('opening the profile again from the Header refills the form and clears its errors', async ({
                page,
            }) => {
                await mockProfileApi(page, route => route.abort())
                await page.goto('/profile')
                await page.getByLabel('Имя', { exact: true }).fill('Ivanов')
                await page.getByRole('button', { name: 'Обновить данные' }).click()
                await expect(page.getByLabel('Имя', { exact: true })).toHaveAttribute('aria-invalid', 'true')

                await page.getByRole('link', { name: 'Профиль' }).click()

                await expect(page.getByLabel('Имя', { exact: true })).toHaveValue('Иван')
                await expect(page.getByLabel('Имя', { exact: true })).not.toHaveAttribute('aria-invalid')
            })
        }

        for (const [name, fail, message] of [
            [
                'a server error',
                (route: Route) => route.fulfill({ status: 500, json: {} }),
                'Не удалось обновить данные. Попробуйте ещё раз',
            ],
            [
                'a lost connection',
                (route: Route) => route.abort('internetdisconnected'),
                'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз',
            ],
        ] as const) {
            test(`explains ${name} and keeps the typed values`, async ({ page }) => {
                await mockProfileApi(page, fail)
                await page.goto('/profile')
                await editProfile(page)

                await page.getByRole('button', { name: 'Обновить данные' }).click()

                await expect(page.getByRole('alert')).toHaveText(message)
                await expect(page.getByLabel('Фамилия', { exact: true })).toHaveValue('  Петров ')
                await expect(page.getByLabel('Город', { exact: true })).toHaveValue('Томск')
                await expect(page).toHaveURL('/profile')
            })
        }
    })
}

test('a session the server rejects while saving ends it and opens the sign-in', async ({ page }) => {
    await mockProfileApi(page, route => route.fulfill({ status: 401, json: { message: 'Unauthorized' } }))
    await page.goto('/profile')
    await editProfile(page)

    await page.getByRole('button', { name: 'Обновить данные' }).click()

    await expect(page).toHaveURL('/sign-in')
    expect(await page.evaluate(() => localStorage.getItem('sessionToken'))).toBeNull()
})

test('an emptied email is sent as an empty string, saved by the server and stays empty after a reload', async ({
    page,
}) => {
    const savedUser = { ...user, email: '', city: 'Томск' }
    const api = await mockProfileApi(page, async route => {
        api.saveOnServer(savedUser)
        await route.fulfill({ json: { success: true, user: savedUser } })
    })
    await page.goto('/profile')
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('ivan@example.com')

    await page.getByLabel('Email', { exact: true }).fill('')
    await page.getByLabel('Город', { exact: true }).fill('Томск')
    await page.getByRole('button', { name: 'Обновить данные' }).click()

    await expect(page.getByRole('status')).toHaveText('Данные профиля обновлены')
    expect(api.updates.map(update => update.body)).toStrictEqual([
        {
            phone: '89131234567',
            profile: { firstname: 'Иван', middlename: 'Иванович', lastname: 'Иванов', email: '', city: 'Томск' },
        },
    ])
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('')

    await page.reload()

    await expect(page.getByLabel('Email', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('placeholder', 'Email')
    await expect(page.getByLabel('Город', { exact: true })).toHaveValue('Томск')
})
