import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    DeliveryCalculatorStore,
    type DeliveryOption,
    type PackageType,
} from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { BrowserLikeRequest, jsonResponse } from '@/shared/tests/fetchStub'

const envelope: PackageType = { id: 'envelope', name: 'Конверт', length: '42', width: '36', height: '5', weight: '2' }
const boxM: PackageType = { id: 'box-m', name: 'Короб M', length: '33', width: '25', height: '15', weight: '5' }
const tomsk = { id: '5', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
const novosibirsk = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
const moscow = { id: '1', name: 'Москва', latitude: 55.7558, longitude: 37.6173 }
const stPetersburg = { id: '2', name: 'Санкт-Петербург', latitude: 59.9343, longitude: 30.3351 }
const points = [moscow, stPetersburg, novosibirsk, tomsk]
const options: DeliveryOption[] = [
    { id: 'default', price: 63389, days: 8, name: 'Стандартная доставка', type: 'default' },
    { id: 'express', price: 126778, days: 4, name: 'Экспресс-доставка', type: 'express' },
]

describe('DeliveryCalculatorStore.calculateDelivery', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let store: DeliveryCalculatorStore

    beforeEach(async () => {
        localStorage.clear()
        fetchMock.mockReset()
        vi.stubGlobal('fetch', fetchMock)
        vi.stubGlobal('Request', BrowserLikeRequest)

        store = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, points }))
        await store.fetchCities()
        store.selectFromCity(moscow)
        store.selectToCity(stPetersburg)
        fetchMock.mockReset()
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('sends nothing without a package and reports that the package is not chosen', async () => {
        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(fetchMock).not.toHaveBeenCalled()
        expect(store.calculationError).toEqual({ kind: 'missingPackage' })
    })

    it('forgets that the package was missing once a package is chosen', async () => {
        await store.calculateDelivery()

        store.selectPackageType(envelope)

        expect(store.calculationError).toBeNull()
    })

    it('sends nothing while the cities are not confirmed by the loaded list', async () => {
        const unconfirmed = new DeliveryCalculatorStore()
        unconfirmed.selectPackageType(envelope)

        await expect(unconfirmed.calculateDelivery()).resolves.toBe(false)
        expect(fetchMock).not.toHaveBeenCalled()

        unconfirmed.selectToCity({ id: '99', name: 'Неизвестный город', latitude: 1, longitude: 1 })
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, points }))
        await unconfirmed.fetchCities()
        fetchMock.mockReset()

        await expect(unconfirmed.calculateDelivery()).resolves.toBe(false)

        expect(fetchMock).not.toHaveBeenCalled()
        expect(unconfirmed.calculationError).toBeNull()
    })

    it('sends the coordinates of the loaded points, not those kept with the chosen city', async () => {
        store.selectFromCity({ ...tomsk, latitude: 0, longitude: 0 })
        store.selectToCity({ ...novosibirsk, latitude: 0, longitude: 0 })
        store.selectPackageType(envelope)
        let body: unknown = null
        fetchMock.mockImplementationOnce(async input => {
            body = JSON.parse(await new Request(input).clone().text())

            return jsonResponse({ success: true, options })
        })

        await store.calculateDelivery()

        expect(body).toMatchObject({
            senderPoint: { latitude: tomsk.latitude, longitude: tomsk.longitude },
            receiverPoint: { latitude: novosibirsk.latitude, longitude: novosibirsk.longitude },
        })
    })

    it('reports a successful calculation and keeps its tariffs', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse({ success: true, options }))

        await expect(store.calculateDelivery()).resolves.toBe(true)

        expect(store.deliveryOptions).toEqual(options)
        expect(store.calculatedPackageId).toBe('envelope')
        expect(store.calculationError).toBeNull()
        expect(store.isCalculating).toBe(false)
    })

    it('saves the tariffs with their package and the chosen tariff, and a reload restores all three together', async () => {
        store.selectFromCity(tomsk)
        store.selectToCity(novosibirsk)
        store.selectPackageType(boxM)
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))

        await store.calculateDelivery()
        store.setSelectedDeliveryOption(options[1])

        expect(localStorage.getItem('deliveryOptions')).toBe(JSON.stringify(options))
        expect(localStorage.getItem('calculatedPackageId')).toBe('box-m')
        expect(localStorage.getItem('selectedDeliveryOption')).toBe(JSON.stringify(options[1]))

        const reloaded = new DeliveryCalculatorStore()
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, reason: '', packages: [envelope, boxM] }))
        await reloaded.fetchPackageTypes()

        expect(reloaded.fromCity).toEqual(tomsk)
        expect(reloaded.toCity).toEqual(novosibirsk)
        expect(reloaded.deliveryOptions).toEqual(options)
        expect(reloaded.selectedDeliveryOption).toEqual(options[1])
        expect(reloaded.calculatedPackageId).toBe('box-m')
        expect(reloaded.packageType).toEqual(boxM)
    })

    it('reports no result while a calculation is in flight', async () => {
        let respond: (response: Response) => void = () => {}
        store.selectPackageType(envelope)
        fetchMock.mockReturnValue(new Promise(resolve => (respond = resolve)))

        const first = store.calculateDelivery()

        expect(store.isCalculating).toBe(true)
        await expect(store.calculateDelivery()).resolves.toBe(false)

        respond(jsonResponse({ success: true, options }))

        await expect(first).resolves.toBe(true)
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('keeps the backend reason when the calculation is rejected', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse({ success: false, reason: 'Город недоступен' }))

        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(store.calculationError).toEqual({ kind: 'rejected', reason: 'Город недоступен' })
    })

    it.each([
        ['without a tariff list', { success: true }],
        ['with a null tariff list', { success: true, options: null }],
        ['with tariffs that are not a list', { success: true, options: { id: 'express' } }],
    ])('treats a successful response %s as a server error', async (_case, body) => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValue(jsonResponse(body))

        await expect(store.calculateDelivery()).resolves.toBe(false)

        expect(store.calculationError).toEqual({ kind: 'server' })
        expect(store.deliveryOptions).toEqual([])
    })

    it('classifies a validation error, a server error and a lost connection', async () => {
        store.selectPackageType(envelope)

        fetchMock.mockResolvedValueOnce(jsonResponse({ message: ['weight must be positive'] }, 400))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'rejected', reason: 'weight must be positive' })

        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'server' })

        fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
        await expect(store.calculateDelivery()).resolves.toBe(false)
        expect(store.calculationError).toEqual({ kind: 'network' })
        expect(store.isCalculating).toBe(false)
    })

    it('does not report the tariffs of an earlier calculation as a result of a failed one', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))
        await store.calculateDelivery()

        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))

        await expect(store.calculateDelivery()).resolves.toBe(false)
    })

    it('clears the previous error when a new calculation starts and succeeds', async () => {
        store.selectPackageType(envelope)
        fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
        await store.calculateDelivery()

        fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))

        await expect(store.calculateDelivery()).resolves.toBe(true)
        expect(store.calculationError).toBeNull()
    })

    it('clears the error when a calculation input changes', async () => {
        const failCalculation = async () => {
            fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))
            await store.calculateDelivery()
            expect(store.calculationError).not.toBeNull()
        }

        store.selectPackageType(envelope)

        await failCalculation()
        store.selectPackageType(boxM)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.selectFromCity(tomsk)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.selectToCity(novosibirsk)
        expect(store.calculationError).toBeNull()

        await failCalculation()
        store.resetCalculationError()
        expect(store.calculationError).toBeNull()
    })

    describe('keeps the tariffs matching the current route and package', () => {
        const otherOptions: DeliveryOption[] = [
            { id: 'default-2', price: 288816, days: 5, name: 'Стандартная доставка', type: 'default' },
        ]

        /** A successful calculation for the envelope with the first tariff chosen, as on the delivery type step. */
        const calculateAndChoose = async () => {
            store.selectPackageType(envelope)
            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options }))
            await store.calculateDelivery()
            store.setSelectedDeliveryOption(options[0])
        }

        const expectNoTariffs = () => {
            expect(store.deliveryOptions).toEqual([])
            expect(store.selectedDeliveryOption).toBeNull()
            expect(store.calculatedPackageId).toBeNull()
            expect(localStorage.getItem('deliveryOptions')).toBeNull()
            expect(localStorage.getItem('selectedDeliveryOption')).toBeNull()
            expect(localStorage.getItem('calculatedPackageId')).toBeNull()
        }

        it.each([
            ['departure city', () => store.selectFromCity(tomsk)],
            ['destination city', () => store.selectToCity(novosibirsk)],
            ['package type', () => store.selectPackageType(boxM)],
        ])('drops the tariffs and the chosen tariff when the %s changes', async (_input, change) => {
            await calculateAndChoose()

            change()

            expectNoTariffs()
            expect(new DeliveryCalculatorStore().deliveryOptions).toEqual([])
        })

        it('keeps the tariffs when the same city or package is picked again', async () => {
            await calculateAndChoose()

            store.selectToCity(stPetersburg)
            store.selectPackageType(envelope)

            expect(store.deliveryOptions).toEqual(options)
            expect(store.selectedDeliveryOption).toEqual(options[0])
        })

        it('drops the previous tariffs and choice as soon as a new calculation starts', async () => {
            let respond: (response: Response) => void = () => {}
            await calculateAndChoose()
            fetchMock.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))

            const recalculation = store.calculateDelivery()

            expectNoTariffs()

            respond(jsonResponse({ success: true, options: otherOptions }))

            await expect(recalculation).resolves.toBe(true)
            expect(store.deliveryOptions).toEqual(otherOptions)
            expect(store.selectedDeliveryOption).toBeNull()
        })

        it('leaves no tariffs after a failed calculation, and a retry with new inputs fills them again', async () => {
            await calculateAndChoose()
            fetchMock.mockResolvedValueOnce(jsonResponse({}, 500))

            await expect(store.calculateDelivery()).resolves.toBe(false)

            expectNoTariffs()

            store.selectToCity(novosibirsk)
            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options: otherOptions }))

            await expect(store.calculateDelivery()).resolves.toBe(true)
            expect(store.deliveryOptions).toEqual(otherOptions)
            expect(store.calculatedPackageId).toBe('envelope')
        })

        it.each([
            ['a lost connection', () => fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')), 'network'],
            ['a server error', () => fetchMock.mockResolvedValueOnce(jsonResponse({}, 500)), 'server'],
            [
                'a rejection',
                () => fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, reason: 'Город недоступен' })),
                'rejected',
            ],
        ])('leaves no earlier tariffs or choice after %s, also after a reload', async (_case, fail, kind) => {
            await calculateAndChoose()
            fail()

            await expect(store.calculateDelivery()).resolves.toBe(false)

            expectNoTariffs()
            expect(store.calculationError?.kind).toBe(kind)

            const reloaded = new DeliveryCalculatorStore()

            expect(reloaded.deliveryOptions).toEqual([])
            expect(reloaded.selectedDeliveryOption).toBeNull()
        })

        it('reports an empty tariff list as no tariffs for the route and keeps nothing from before', async () => {
            await calculateAndChoose()
            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options: [] }))

            await expect(store.calculateDelivery()).resolves.toBe(false)

            expectNoTariffs()
            expect(store.calculationError).toEqual({ kind: 'noOptions' })
        })

        it('keeps the restored result when a calculation is started after a reload before the package is shown', async () => {
            await calculateAndChoose()
            const reloaded = new DeliveryCalculatorStore()
            fetchMock.mockReset()
            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, points }))
            await reloaded.fetchCities()
            fetchMock.mockReset()

            await expect(reloaded.calculateDelivery()).resolves.toBe(false)

            expect(fetchMock).not.toHaveBeenCalled()
            expect(reloaded.packageType).toBeNull()
            expect(reloaded.calculationError).toEqual({ kind: 'missingPackage' })
            expect(reloaded.deliveryOptions).toEqual(options)
            expect(reloaded.selectedDeliveryOption).toEqual(options[0])
            expect(reloaded.calculatedPackageId).toBe('envelope')
            expect(localStorage.getItem('deliveryOptions')).toBe(JSON.stringify(options))

            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, reason: '', packages: [envelope, boxM] }))
            await reloaded.fetchPackageTypes()

            expect(reloaded.packageType).toEqual(envelope)
            expect(reloaded.calculationError).toBeNull()
            expect(reloaded.deliveryOptions).toEqual(options)
            expect(reloaded.selectedDeliveryOption).toEqual(options[0])
        })

        it('asks to choose the tariff again after a successful recalculation for a new package', async () => {
            await calculateAndChoose()
            store.selectPackageType(boxM)
            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options: otherOptions }))

            await expect(store.calculateDelivery()).resolves.toBe(true)

            expect(store.deliveryOptions).toEqual(otherOptions)
            expect(store.selectedDeliveryOption).toBeNull()
            expect(store.calculatedPackageId).toBe('box-m')
            expect(store.calculationError).toBeNull()
            expect(localStorage.getItem('selectedDeliveryOption')).toBeNull()
        })

        it('ignores a response that arrives after the route changed', async () => {
            let respond: (response: Response) => void = () => {}
            store.selectPackageType(envelope)
            fetchMock.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))

            const outdated = store.calculateDelivery()
            store.selectToCity(novosibirsk)
            respond(jsonResponse({ success: true, options }))

            await expect(outdated).resolves.toBe(false)
            expectNoTariffs()
            expect(store.calculationError).toBeNull()
            expect(store.isCalculating).toBe(false)
        })

        it('ignores an error that arrives after the package changed', async () => {
            let fail: (error: Error) => void = () => {}
            store.selectPackageType(envelope)
            fetchMock.mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)))

            const outdated = store.calculateDelivery()
            store.selectPackageType(boxM)
            fail(new TypeError('Failed to fetch'))

            await expect(outdated).resolves.toBe(false)
            expect(store.calculationError).toBeNull()
        })

        it('keeps the result of the latest calculation after several in a row', async () => {
            let respond: (response: Response) => void = () => {}
            store.selectPackageType(envelope)
            fetchMock.mockReturnValueOnce(new Promise(resolve => (respond = resolve)))

            const outdated = store.calculateDelivery()
            store.selectToCity(novosibirsk)
            respond(jsonResponse({ success: true, options }))
            await outdated

            expectNoTariffs()

            fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, options: otherOptions }))

            await expect(store.calculateDelivery()).resolves.toBe(true)
            expect(store.deliveryOptions).toEqual(otherOptions)
            expect(store.toCity).toEqual(novosibirsk)
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('does not send an order with a tariff calculated for another route or package', async () => {
            await calculateAndChoose()
            store.setRecipient({
                lastName: 'Климов',
                firstName: 'Алексей',
                middleName: 'Алексеевич',
                phone: '+7 999 999 99 99',
            })
            store.setSender({
                lastName: 'Иванов',
                firstName: 'Иван',
                middleName: 'Иванович',
                phone: '+7 999 999 99 99',
            })
            store.setPickupAddress({ street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' })
            store.setDeliveryAddress({ street: 'Евдокима Огнева', house: '19', apartment: '40', courierNote: '' })
            fetchMock.mockClear()

            store.selectToCity(novosibirsk)

            await expect(store.submitOrder()).resolves.toBeNull()
            expect(store.orderSubmitError).toEqual({ kind: 'missingData', fields: ['package', 'deliveryOption'] })
            expect(fetchMock).not.toHaveBeenCalled()
        })
    })
})
