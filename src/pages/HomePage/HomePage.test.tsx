import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'
import { RootStore } from '@/store/RootStore'

import HomePage from './HomePage'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
}))

const points = {
    success: true,
    points: [
        { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 },
        { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 },
    ],
}

const packageTypes = {
    success: true,
    reason: '',
    packages: [
        { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' },
        { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' },
    ],
}

const calculated = {
    success: true,
    options: [{ id: 'express', price: 126778, days: 4, name: 'Экспресс-доставка', type: 'express' }],
}

/** Answers the reference data requests; the calculation answers with `calculation`, one call each. */
const stubApi = (
    fetchMock: ReturnType<typeof vi.fn<typeof fetch>>,
    calculation: Response[],
    loadedPoints: typeof points = points
) => {
    fetchMock.mockImplementation(async input => {
        const { pathname } = new URL(new Request(input).url)

        if (pathname.endsWith('/delivery/points')) return jsonResponse(loadedPoints)
        if (pathname.endsWith('/delivery/package/types')) return jsonResponse(packageTypes)

        const response = calculation.shift()

        if (!response) throw new Error(`Unexpected request to ${pathname}`)

        return response
    })
}

const calculationRequests = (fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) =>
    fetchMock.mock.calls.filter(([input]) => new Request(input).url.endsWith('/delivery/calc'))

// The page renders the calculator twice (Desktop and Mobile); jsdom applies no media queries, so the
// tests work with the first copy, the same markup and handlers serve both layouts.
const calculatorOf = () => {
    const card = screen.getAllByRole('heading', { name: 'Рассчитать доставку' })[0].parentElement

    if (!card) throw new Error('The calculator card is not rendered')

    return within(card)
}

const selectPackage = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
    await user.click(calculatorOf().getByRole('button', { name: /Выберите размер|Конверт|Короб/ }))
    await user.click(await screen.findByRole('button', { name }))
}

const renderPage = (store = new RootStore()) => {
    void store.deliveryCalculatorStore.loadReferenceData()

    const { unmount } = render(
        <StoreContext value={store}>
            <HomePage />
        </StoreContext>,
        { wrapper: I18nProvider }
    )

    return { store, unmount }
}

describe('HomePage', () => {
    const fetchMock = vi.fn<typeof fetch>()

    beforeEach(() => {
        localStorage.clear()
        localStorage.setItem('fromCity', JSON.stringify(points.points[0]))
        localStorage.setItem('toCity', JSON.stringify(points.points[1]))
        fetchMock.mockReset()
        router.navigate.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('shows no chosen city and keeps «Рассчитать» disabled before the backend list arrives', async () => {
        localStorage.clear()
        stubApi(fetchMock, [])
        const store = new RootStore()
        render(
            <StoreContext value={store}>
                <HomePage />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

        expect(calculatorOf().getAllByText('Выберите город')).toHaveLength(2)
        expect(calculatorOf().getByRole('button', { name: 'Рассчитать' })).toBeDisabled()
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('does not request the reference lists again when the page is opened again', async () => {
        stubApi(fetchMock, [])
        const store = new RootStore()
        await store.deliveryCalculatorStore.loadReferenceData()
        fetchMock.mockClear()

        for (let visit = 0; visit < 2; visit += 1) {
            const { unmount } = render(
                <StoreContext value={store}>
                    <HomePage />
                </StoreContext>,
                { wrapper: I18nProvider }
            )
            unmount()
        }

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('links the popular cities to the loaded points by id and picks the backend point', async () => {
        const user = userEvent.setup()
        const tomsk = { id: '12', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
        stubApi(fetchMock, [], { success: true, points: [...points.points, tomsk] })
        const { store } = renderPage()

        const [fromTomsk] = await calculatorOf().findAllByRole('button', { name: 'Томск' })
        await user.click(fromTomsk)

        expect(store.deliveryCalculatorStore.fromCity).toEqual(tomsk)
        expect(calculatorOf().queryByRole('button', { name: 'Новосибирск' })).not.toBeInTheDocument()
    })

    it('reports a city list that cannot be loaded and loads it again with «Повторить»', async () => {
        const user = userEvent.setup()
        let isPointsAvailable = false
        fetchMock.mockImplementation(async input => {
            const { pathname } = new URL(new Request(input).url)

            if (pathname.endsWith('/delivery/points')) {
                return isPointsAvailable ? jsonResponse(points) : jsonResponse({ success: false, reason: 'Недоступно' })
            }

            return jsonResponse(packageTypes)
        })
        renderPage()

        expect(await calculatorOf().findByRole('alert')).toHaveTextContent('Не удалось загрузить список городов')
        await selectPackage(user, /Конверт/)
        expect(calculatorOf().getByRole('button', { name: 'Рассчитать' })).toBeDisabled()

        isPointsAvailable = true
        await user.click(calculatorOf().getByRole('button', { name: 'Повторить' }))

        await waitFor(() => expect(calculatorOf().queryByRole('alert')).not.toBeInTheDocument())
        expect(calculatorOf().getByRole('button', { name: 'Рассчитать' })).toBeEnabled()
        expect(calculatorOf().queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    })

    it('reports an empty city list and a package list that cannot be loaded separately', async () => {
        fetchMock.mockImplementation(async input => {
            const { pathname } = new URL(new Request(input).url)

            return pathname.endsWith('/delivery/points')
                ? jsonResponse({ success: true, points: [] })
                : jsonResponse({ success: false, reason: 'Недоступно' })
        })
        renderPage()

        await waitFor(() => expect(calculatorOf().getAllByRole('alert')).toHaveLength(2))
        expect(calculatorOf().getByText('Сейчас нет доступных городов для доставки')).toBeInTheDocument()
        expect(calculatorOf().getByText('Не удалось загрузить размеры посылок')).toBeInTheDocument()
    })

    it('keeps «Рассчитать» disabled in both layouts until a package size is selected', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [])
        renderPage()

        for (const button of screen.getAllByRole('button', { name: 'Рассчитать' })) {
            expect(button).toBeDisabled()
        }

        await selectPackage(user, /Конверт/)

        for (const button of screen.getAllByRole('button', { name: 'Рассчитать' })) {
            expect(button).toBeEnabled()
        }
    })

    it('keeps «Рассчитать» disabled while a chosen city is not among the cities loaded from the backend', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [], { success: true, points: points.points.slice(0, 1) })
        const { store } = renderPage()

        await waitFor(() => expect(store.deliveryCalculatorStore.isLoadingCities).toBe(false))
        await selectPackage(user, /Конверт/)

        for (const button of screen.getAllByRole('button', { name: 'Рассчитать' })) {
            expect(button).toBeDisabled()
        }

        expect(calculationRequests(fetchMock)).toHaveLength(0)
    })

    it('reports a route without tariffs under the button and stays on the page', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse({ success: true, options: [] })])
        renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        expect(await calculatorOf().findByRole('alert')).toHaveTextContent(
            'Для этого маршрута нет доступных тарифов. Выберите другие города или размер посылки'
        )
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('asks to choose the package size when a calculation is started without it', async () => {
        stubApi(fetchMock, [])
        const { store } = renderPage()

        await act(() => store.deliveryCalculatorStore.calculateDelivery())

        expect(calculatorOf().getByRole('alert')).toHaveTextContent(
            'Выберите размер посылки, чтобы рассчитать доставку'
        )
        expect(calculationRequests(fetchMock)).toHaveLength(0)
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('does not move on without a package even when tariffs of an earlier calculation are stored', async () => {
        const user = userEvent.setup()
        localStorage.setItem('deliveryOptions', JSON.stringify(calculated.options))
        localStorage.setItem('calculatedPackageId', 'no-longer-offered')
        stubApi(fetchMock, [])
        renderPage()

        const button = calculatorOf().getByRole('button', { name: 'Рассчитать' })

        expect(button).toBeDisabled()
        await user.click(button)

        expect(router.navigate).not.toHaveBeenCalled()
        expect(calculationRequests(fetchMock)).toHaveLength(0)
    })

    it('moves to the delivery type step after a successful calculation', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse(calculated)])
        renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        await waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/deliverymethod' }))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('disables «Рассчитать» while the calculation is in flight', async () => {
        const user = userEvent.setup()
        let respond: (response: Response) => void = () => {}
        stubApi(fetchMock, [])
        renderPage()
        await selectPackage(user, /Конверт/)
        fetchMock.mockImplementationOnce(() => new Promise(resolve => (respond = resolve)))

        const button = calculatorOf().getByRole('button', { name: 'Рассчитать' })
        await user.click(button)

        expect(button).toBeDisabled()
        expect(button).toHaveAttribute('aria-busy', 'true')

        respond(jsonResponse(calculated))

        await waitFor(() => expect(router.navigate).toHaveBeenCalledTimes(1))
    })

    it('shows the backend reason and stays on the page when the calculation is rejected', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse({ success: false, reason: 'Город недоступен' })])
        renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        expect(await calculatorOf().findByRole('alert')).toHaveTextContent(
            'Не удалось рассчитать доставку: Город недоступен'
        )
        expect(router.navigate).not.toHaveBeenCalled()
        expect(calculatorOf().getByRole('button', { name: 'Рассчитать' })).toBeEnabled()
    })

    it('shows a server and a network error and replaces it after a successful retry', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse({}, 500), jsonResponse(calculated)])
        renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        expect(await calculatorOf().findByRole('alert')).toHaveTextContent(
            'Не удалось рассчитать доставку. Попробуйте ещё раз'
        )
        expect(router.navigate).not.toHaveBeenCalled()

        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        await waitFor(() => expect(router.navigate).toHaveBeenCalledWith({ to: '/deliverymethod' }))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('shows a connection error', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [])
        renderPage()
        await selectPackage(user, /Конверт/)
        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))

        expect(await calculatorOf().findByRole('alert')).toHaveTextContent(
            'Нет связи с сервером. Проверьте подключение и попробуйте ещё раз'
        )
    })

    it('hides the error once the package size changes', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse({}, 500)])
        renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))
        await calculatorOf().findByRole('alert')

        await selectPackage(user, /Короб M/)

        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('does not show an error that a calculation still in flight set after the user left', async () => {
        const user = userEvent.setup()
        let respond: (response: Response) => void = () => {}
        stubApi(fetchMock, [])
        const { store, unmount } = renderPage()
        await selectPackage(user, /Конверт/)
        fetchMock.mockImplementationOnce(() => new Promise(resolve => (respond = resolve)))

        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))
        unmount()
        respond(jsonResponse({}, 500))
        await waitFor(() => expect(store.deliveryCalculatorStore.isCalculating).toBe(false))

        renderPage(store)

        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('keeps the selected size and an enabled button when the user comes back to the page', async () => {
        const user = userEvent.setup()
        stubApi(fetchMock, [jsonResponse({}, 500)])
        const { store, unmount } = renderPage()

        await selectPackage(user, /Конверт/)
        await user.click(calculatorOf().getByRole('button', { name: 'Рассчитать' }))
        await calculatorOf().findByRole('alert')

        // Leaving and opening the page again: the selection stays in the store, the error of the visit does not.
        unmount()
        renderPage(store)

        expect(calculatorOf().getByRole('button', { name: /Конверт/ })).toBeInTheDocument()
        expect(calculatorOf().getByRole('button', { name: 'Рассчитать' })).toBeEnabled()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
})
