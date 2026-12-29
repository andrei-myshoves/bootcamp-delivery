import { test, expect, type Locator, type Page } from '@playwright/test'

const points = {
    success: true,
    points: [
        { id: '1', name: 'Москва', latitude: 55.75, longitude: 37.61 },
        { id: '2', name: 'Санкт-Петербург', latitude: 59.93, longitude: 30.33 },
        { id: '3', name: 'Новосибирск', latitude: 55.03, longitude: 82.92 },
        { id: '12', name: 'Томск', latitude: 56.48, longitude: 84.95 },
    ],
}

const cityNames = points.points.map(({ name }) => name).join(' ')

const viewports = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 375, height: 667 },
    { width: 320, height: 568 },
]

interface ShiftLog {
    __layoutShifts: number[]
}

const recordLayoutShifts = (page: Page) =>
    page.addInitScript(() => {
        const log = window as unknown as ShiftLog
        log.__layoutShifts = []

        new PerformanceObserver(list => {
            for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
                if (!entry.hadRecentInput) {
                    log.__layoutShifts.push(entry.value)
                }
            }
        }).observe({ type: 'layout-shift', buffered: true })
    })

const layoutShifts = (page: Page) =>
    page.evaluate(
        () =>
            new Promise<number[]>(resolve =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve([...(window as unknown as ShiftLog).__layoutShifts]))
                )
            )
    )

const holdCities = async (page: Page) => {
    let release: (status: 200 | 500) => void = () => {}
    const answer = new Promise<200 | 500>(resolve => (release = resolve))

    await page.route('**/delivery/points', async route => {
        const status = await answer

        await route.fulfill(status === 200 ? { json: points } : { status, json: {} })
    })
    await page.route('**/delivery/package/types', route =>
        route.fulfill({ json: { success: true, reason: '', packages: [] } })
    )

    return release
}

const loadWebFont = (page: Page, text: string) =>
    page.evaluate(async sample => {
        const loaded = await document.fonts.load(`16px ${getComputedStyle(document.body).fontFamily}`, sample)
        await document.fonts.ready

        return loaded.length
    }, text)

const visible = (page: Page, testId: string) => page.locator(`[data-testid="${testId}"]:visible`)

const top = async (locator: Locator) => {
    const box = await locator.boundingBox()

    if (!box) {
        throw new Error('element is not rendered')
    }

    return box.y
}

for (const viewport of viewports) {
    test.describe(`City block layout at ${viewport.width}`, () => {
        test.use({ viewport })

        test('the late city list does not move the form', async ({ page }) => {
            await recordLayoutShifts(page)
            const release = await holdCities(page)
            await page.goto('/')
            const fromTrigger = visible(page, 'city-select-trigger').first()
            const toTrigger = visible(page, 'city-select-trigger').nth(1)
            await expect(fromTrigger).toBeVisible()
            expect(await loadWebFont(page, cityNames), 'web font faces loaded').toBeGreaterThan(0)
            const calculate = page.getByRole('button', { name: 'Рассчитать' }).locator('visible=true')
            const toBefore = await top(toTrigger)
            const calculateBefore = await top(calculate)
            const shiftsBefore = (await layoutShifts(page)).length

            release(200)
            const popular = page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first()
            await expect(popular).toBeVisible()

            expect(await top(toTrigger)).toBe(toBefore)
            expect(await top(calculate)).toBe(calculateBefore)
            expect((await layoutShifts(page)).slice(shiftsBefore)).toEqual([])
            const overflow = await page.evaluate(
                () => document.documentElement.scrollWidth - document.documentElement.clientWidth
            )
            expect(overflow).toBe(0)

            await popular.click()
            await expect(fromTrigger).toContainText('Санкт-Петербург')
        })
    })
}

test.describe('City block layout edge cases', () => {
    test.use({ viewport: { width: 375, height: 667 } })

    test('keeps no reserved place when the city list cannot be loaded', async ({ page }) => {
        const release = await holdCities(page)
        await page.goto('/')
        const fromTrigger = visible(page, 'city-select-trigger').first()
        await expect(fromTrigger).toBeVisible()

        release(500)

        await expect(page.locator('[aria-hidden="true"].invisible')).toHaveCount(0)
        await expect(page.locator('[data-testid="city-select-trigger"] + div')).toHaveCount(0)
    })

    test('a second visit shows the popular cities at once, without placeholders or shifts', async ({ page }) => {
        let releaseLater: () => void = () => {}
        const laterAnswer = new Promise<void>(resolve => (releaseLater = resolve))
        let requests = 0
        await page.route('**/delivery/points', async route => {
            requests += 1

            if (requests > 1) {
                await laterAnswer
            }

            await route.fulfill({ json: points })
        })
        await page.route('**/delivery/package/types', route =>
            route.fulfill({ json: { success: true, reason: '', packages: [] } })
        )
        await page.goto('/')
        const popular = page.getByRole('button', { name: 'Санкт-Петербург' }).locator('visible=true').first()
        await expect(popular).toBeVisible()
        await page.getByTestId('footer-tab-profile').click()
        await expect(page).toHaveURL('/sign-in')
        await page.evaluate(() => {
            const log = window as unknown as ShiftLog
            log.__layoutShifts = []

            new PerformanceObserver(list => {
                for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
                    if (!entry.hadRecentInput) {
                        log.__layoutShifts.push(entry.value)
                    }
                }
            }).observe({ type: 'layout-shift' })
        })

        await page.goBack()

        await expect(page).toHaveURL('/')
        await expect(popular).toBeVisible()
        await expect(page.locator('[aria-hidden="true"].invisible')).toHaveCount(0)
        expect(await loadWebFont(page, cityNames), 'web font faces loaded').toBeGreaterThan(0)
        const toTrigger = visible(page, 'city-select-trigger').nth(1)
        const toBefore = await top(toTrigger)
        const shiftsBefore = (await layoutShifts(page)).length

        releaseLater()
        await page.waitForLoadState('networkidle')

        expect((await layoutShifts(page)).slice(shiftsBefore)).toEqual([])
        expect(await top(toTrigger)).toBe(toBefore)
        await expect(page.locator('[aria-hidden="true"].invisible')).toHaveCount(0)
    })
})
