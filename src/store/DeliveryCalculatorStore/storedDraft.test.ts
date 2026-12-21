import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { isPersonValid } from '@/shared/lib/checkout-validation'
import { DeliveryCalculatorStore } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { getBrowserStorage, readDraft, toRecipientData } from './storedDraft'

const recipient = { lastName: 'Климов', firstName: 'Алексей', middleName: '', phone: '+7 999 999 99 99' }
const sender = { lastName: 'Smith', firstName: 'John', middleName: '', phone: '+7 999 123 45 67' }
const address = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }
const option = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const tomsk = { id: '5', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
const novosibirsk = { id: '3', name: 'Новосибирск', latitude: 55.0084, longitude: 82.9357 }
const EMPTY_PERSON = { lastName: '', firstName: '', middleName: '', phone: '' }
const placedOrder = {
    id: 'order-1',
    price: 78000,
    deliveryOptionName: 'Экспресс-доставка',
    fromCityName: 'Томск',
    toCityName: 'Санкт-Петербург',
    recipient,
    sender,
    pickupAddress: address,
    deliveryAddress: address,
    payer: 'sender',
}
const EMPTY_DRAFT = {
    fromCity: null,
    toCity: null,
    deliveryOptions: [],
    selectedDeliveryOption: null,
    calculatedPackageId: null,
    recipient: null,
    sender: null,
    pickupAddress: null,
    deliveryAddress: null,
    leaveAtDoor: false,
    payer: null,
    lastOrder: null,
}
const storageDenied = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
}

/** Writes raw strings, exactly as a damaged or foreign localStorage could hold them. */
const saveRaw = (values: Record<string, string>) => {
    for (const [key, value] of Object.entries(values)) {
        localStorage.setItem(key, value)
    }
}

/** A complete, valid draft; each test damages one part of it. */
const saveValidDraft = () =>
    saveRaw({
        fromCity: JSON.stringify(tomsk),
        toCity: JSON.stringify(novosibirsk),
        deliveryOptions: JSON.stringify([option]),
        selectedDeliveryOption: JSON.stringify(option),
        calculatedPackageId: 'envelope',
        recipient: JSON.stringify(recipient),
        sender: JSON.stringify(sender),
        pickupAddress: JSON.stringify(address),
        deliveryAddress: JSON.stringify(address),
        leaveAtDoor: 'true',
        payer: 'sender',
    })

describe('reading the saved draft', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('restores a valid draft unchanged after a reload', () => {
        saveValidDraft()

        const store = new DeliveryCalculatorStore()

        expect(store.recipient).toEqual(recipient)
        expect(store.sender).toEqual(sender)
        expect(store.pickupAddress).toEqual(address)
        expect(store.fromCity).toEqual(tomsk)
        expect(store.deliveryOptions).toEqual([option])
        expect(store.selectedDeliveryOption).toEqual(option)
        expect(store.leaveAtDoor).toBe(true)
        expect(store.payer).toBe('sender')
    })

    it.each([
        ['broken JSON', '{"lastName": "Климов",'],
        ['a string', '"Климов"'],
        ['an array', '["Климов", "Алексей"]'],
        ['null', 'null'],
        ['a number', '42'],
    ])('treats a recipient saved as %s as absent and keeps the other parts', (_case, saved) => {
        saveValidDraft()
        saveRaw({ recipient: saved })

        const store = new DeliveryCalculatorStore()

        expect(store.recipient).toEqual(EMPTY_PERSON)
        expect(store.sender).toEqual(sender)
        expect(store.pickupAddress).toEqual(address)
        expect(store.selectedDeliveryOption).toEqual(option)
    })

    it('leaves a field of a wrong type empty and keeps the valid fields of the same form', () => {
        saveRaw({ sender: JSON.stringify({ lastName: 123, middleName: 7, phone: ['+7'], extra: true }) })
        saveRaw({ recipient: JSON.stringify({ lastName: 'Климов', phone: '+7 999 999 99 99' }) })

        const store = new DeliveryCalculatorStore()

        expect(store.sender).toEqual(EMPTY_PERSON)
        expect(store.recipient).toEqual({
            lastName: 'Климов',
            firstName: '',
            middleName: '',
            phone: '+7 999 999 99 99',
        })
        expect(isPersonValid(store.recipient)).toBe(false)
    })

    it('loads names that break the rules as typed, so the step shows them with an error instead of dropping them', () => {
        saveRaw({ recipient: JSON.stringify({ ...recipient, lastName: 'Ивaнов', firstName: '   ' }) })

        const store = new DeliveryCalculatorStore()

        expect(store.recipient.lastName).toBe('Ивaнов')
        expect(isPersonValid(store.recipient)).toBe(false)
    })

    it('survives broken JSON in every saved key', () => {
        const keys = [
            'fromCity',
            'toCity',
            'deliveryOptions',
            'selectedDeliveryOption',
            'lastOrder',
            'recipient',
            'sender',
            'pickupAddress',
            'deliveryAddress',
            'leaveAtDoor',
        ]
        saveRaw(Object.fromEntries(keys.map(key => [key, '{broken'])))

        const store = new DeliveryCalculatorStore()

        expect(store.fromCity).toBeNull()
        expect(store.deliveryOptions).toEqual([])
        expect(store.selectedDeliveryOption).toBeNull()
        expect(store.lastOrder).toBeNull()
        expect(store.recipient).toEqual(EMPTY_PERSON)
        expect(store.leaveAtDoor).toBe(false)
    })

    it('drops the tariffs when a saved city cannot be read: they belonged to another route', () => {
        saveValidDraft()
        saveRaw({ toCity: JSON.stringify({ id: 2, name: 'Санкт-Петербург' }) })

        const store = new DeliveryCalculatorStore()

        expect(store.deliveryOptions).toEqual([])
        expect(store.selectedDeliveryOption).toBeNull()
        expect(store.calculatedPackageId).toBeNull()
        expect(store.recipient).toEqual(recipient)
    })

    it('drops a chosen tariff that is not among the restored tariffs', () => {
        saveValidDraft()
        saveRaw({ deliveryOptions: '[{"id":' })

        const store = new DeliveryCalculatorStore()

        expect(store.deliveryOptions).toEqual([])
        expect(store.selectedDeliveryOption).toBeNull()
        expect(store.recipient).toEqual(recipient)
    })

    it('ignores tariffs, a chosen tariff and a created order of a wrong shape', () => {
        saveRaw({
            deliveryOptions: JSON.stringify([option, { id: 'x', price: '780' }]),
            selectedDeliveryOption: JSON.stringify({ id: 'express' }),
            lastOrder: JSON.stringify({ id: 'order', price: 78000, recipient: 'Климов' }),
            leaveAtDoor: '"yes"',
        })

        const store = new DeliveryCalculatorStore()

        expect(store.deliveryOptions).toEqual([])
        expect(store.selectedDeliveryOption).toBeNull()
        expect(store.lastOrder).toBeNull()
        expect(store.leaveAtDoor).toBe(false)
    })

    it('removes only the broken key while reading, so it does not come back after the next reload', () => {
        saveValidDraft()
        saveRaw({ recipient: '{broken' })

        new DeliveryCalculatorStore()

        expect(localStorage.getItem('recipient')).toBeNull()
        expect(localStorage.getItem('sender')).toBe(JSON.stringify(sender))
        expect(localStorage.getItem('deliveryOptions')).toBe(JSON.stringify([option]))
    })
})

describe('toRecipientData', () => {
    it('is null for anything but an object', () => {
        for (const value of [null, 'Климов', 42, ['Климов'], true]) {
            expect(toRecipientData(value)).toBeNull()
        }
    })
})

describe('readDraft', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('gives an empty draft for an empty storage and for an unavailable one', () => {
        expect(readDraft(localStorage)).toEqual(EMPTY_DRAFT)
        expect(readDraft(null)).toEqual(EMPTY_DRAFT)
    })

    it('returns every checked value of a valid draft', () => {
        saveValidDraft()
        saveRaw({ toCity: JSON.stringify(tomsk), lastOrder: JSON.stringify(placedOrder) })

        expect(readDraft(localStorage)).toEqual({
            fromCity: tomsk,
            toCity: tomsk,
            deliveryOptions: [option],
            selectedDeliveryOption: option,
            calculatedPackageId: 'envelope',
            recipient,
            sender,
            pickupAddress: address,
            deliveryAddress: address,
            leaveAtDoor: true,
            payer: 'sender',
            lastOrder: placedOrder,
        })
    })

    it.each([
        ['fromCity', 'fromCity', null],
        ['toCity', 'toCity', null],
        ['lastOrder', 'lastOrder', null],
        ['recipient', 'recipient', null],
        ['sender', 'sender', null],
        ['pickupAddress', 'pickupAddress', null],
        ['deliveryAddress', 'deliveryAddress', null],
        ['leaveAtDoor', 'leaveAtDoor', false],
    ] as const)('reads broken JSON in «%s» as absent and removes the key', (key, field, absent) => {
        saveValidDraft()
        saveRaw({ [key]: '{broken' })

        expect(readDraft(localStorage)[field]).toEqual(absent)
        expect(localStorage.getItem(key)).toBeNull()
        expect(localStorage.getItem('sender') ?? localStorage.getItem('recipient')).not.toBeNull()
    })

    it.each([
        ['an empty id', { ...tomsk, id: '' }],
        ['an empty name', { ...tomsk, name: '' }],
        ['a numeric id', { ...tomsk, id: 5 }],
        ['text coordinates', { ...tomsk, latitude: '56.48' }],
        ['no longitude', { id: '5', name: 'Томск', latitude: 56.4847 }],
    ])('rejects a city with %s', (_case, city) => {
        saveRaw({ fromCity: JSON.stringify(city) })

        expect(readDraft(localStorage).fromCity).toBeNull()
        expect(localStorage.getItem('fromCity')).toBeNull()
    })

    it.each([
        ['a text price', { ...option, price: '780' }],
        ['a text term', { ...option, days: '1' }],
        ['no type', { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка' }],
        ['a numeric id', { ...option, id: 1 }],
        ['an infinite price', { ...option, price: Infinity }],
    ])('rejects the whole tariff list when a tariff has %s', (_case, tariff) => {
        saveValidDraft()
        saveRaw({ deliveryOptions: JSON.stringify([option, tariff]) })

        const draft = readDraft(localStorage)

        expect(draft.deliveryOptions).toEqual([])
        expect(draft.selectedDeliveryOption).toBeNull()
        expect(localStorage.getItem('deliveryOptions')).toBeNull()
    })

    it.each([
        ['an empty id', { ...placedOrder, id: '' }],
        ['a text price', { ...placedOrder, price: '780' }],
        ['an unknown payer', { ...placedOrder, payer: 'nobody' }],
        ['a broken recipient', { ...placedOrder, recipient: 'Климов' }],
        ['an address without fields', { ...placedOrder, deliveryAddress: {} }],
    ])('rejects a created order with %s', (_case, order) => {
        saveRaw({ lastOrder: JSON.stringify(order) })

        expect(readDraft(localStorage).lastOrder).toBeNull()
        expect(localStorage.getItem('lastOrder')).toBeNull()
    })

    it.each([
        ['an array', '["Климов"]'],
        ['a number', '42'],
        ['null', 'null'],
    ])('rejects person and address forms saved as %s', (_case, saved) => {
        saveRaw({ recipient: saved, pickupAddress: saved })

        const draft = readDraft(localStorage)

        expect(draft.recipient).toBeNull()
        expect(draft.pickupAddress).toBeNull()
        expect(localStorage.getItem('recipient')).toBeNull()
        expect(localStorage.getItem('pickupAddress')).toBeNull()
    })

    it.each([
        ['receiver', 'receiver'],
        ['sender', 'sender'],
        ['nobody', null],
        ['"sender"', null],
        ['', null],
    ])('reads the payer «%s» through isPayer as %s', (saved, payer) => {
        saveRaw({ payer: saved })

        expect(readDraft(localStorage).payer).toBe(payer)
        expect(localStorage.getItem('payer')).toBe(payer)
    })

    it('rejects a «leave at door» flag that is not a boolean', () => {
        saveRaw({ leaveAtDoor: '"yes"' })

        expect(readDraft(localStorage).leaveAtDoor).toBe(false)
        expect(localStorage.getItem('leaveAtDoor')).toBeNull()
    })

    it.each([
        ['tariffs without the package they were calculated for', 'calculatedPackageId'],
        ['tariffs without the departure city they were calculated from', 'fromCity'],
        ['tariffs without the destination city they were calculated to', 'toCity'],
        ['a calculated package without its tariffs', 'deliveryOptions'],
    ])('drops %s together with the chosen tariff', (_case, missingKey) => {
        saveValidDraft()
        localStorage.removeItem(missingKey)

        const draft = readDraft(localStorage)

        expect(draft.deliveryOptions).toEqual([])
        expect(draft.calculatedPackageId).toBeNull()
        expect(draft.selectedDeliveryOption).toBeNull()
        expect(draft.recipient).toEqual(recipient)

        for (const key of ['deliveryOptions', 'calculatedPackageId', 'selectedDeliveryOption']) {
            expect(localStorage.getItem(key)).toBeNull()
        }
    })

    it('drops a calculated package saved with an empty tariff list', () => {
        saveValidDraft()
        saveRaw({ deliveryOptions: '[]' })

        const draft = readDraft(localStorage)

        expect(draft.calculatedPackageId).toBeNull()
        expect(draft.selectedDeliveryOption).toBeNull()
        expect(localStorage.getItem('calculatedPackageId')).toBeNull()
        expect(localStorage.getItem('deliveryOptions')).toBeNull()
    })

    it('drops the calculation of a route whose saved city cannot be read, in memory and in the storage', () => {
        saveValidDraft()
        saveRaw({ toCity: JSON.stringify({ id: 2, name: 'Санкт-Петербург' }) })

        const draft = readDraft(localStorage)

        expect(draft.deliveryOptions).toEqual([])
        expect(draft.calculatedPackageId).toBeNull()
        expect(localStorage.getItem('deliveryOptions')).toBeNull()
        expect(localStorage.getItem('calculatedPackageId')).toBeNull()
        expect(localStorage.getItem('toCity')).toBeNull()
    })

    it('takes the chosen tariff from the restored list and drops one that is not in it', () => {
        saveValidDraft()
        saveRaw({ selectedDeliveryOption: JSON.stringify({ ...option, price: 1 }) })

        expect(readDraft(localStorage).selectedDeliveryOption).toEqual(option)

        saveRaw({ selectedDeliveryOption: JSON.stringify({ ...option, id: 'default' }) })

        expect(readDraft(localStorage).selectedDeliveryOption).toBeNull()
        expect(localStorage.getItem('selectedDeliveryOption')).toBeNull()
        expect(localStorage.getItem('deliveryOptions')).toBe(JSON.stringify([option]))
    })

    it('gives an empty draft instead of throwing when the storage cannot be read', () => {
        saveValidDraft()
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(storageDenied)

        expect(readDraft(localStorage)).toEqual(EMPTY_DRAFT)
    })

    it('still drops a broken value when the storage refuses to remove it', () => {
        saveValidDraft()
        saveRaw({ recipient: '{broken' })
        vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(storageDenied)

        const draft = readDraft(localStorage)

        expect(draft.recipient).toBeNull()
        expect(draft.sender).toEqual(sender)
    })

    it('gives an empty draft for any error of the storage, not only a browser refusal', () => {
        saveValidDraft()
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new TypeError('not a storage')
        })

        expect(readDraft(localStorage)).toEqual(EMPTY_DRAFT)
    })
})

describe('getBrowserStorage', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('is the localStorage of the page', () => {
        expect(getBrowserStorage()).toBe(window.localStorage)
    })

    it('is null when the browser blocks the storage of the site', () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(storageDenied)

        expect(getBrowserStorage()).toBeNull()
    })
})

describe('the store with a storage that fails', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('starts with an empty draft and keeps every change in memory when the browser blocks the storage', () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(storageDenied)

        const store = new DeliveryCalculatorStore()

        expect(store.fromCity).toBeNull()
        expect(store.recipient).toEqual(EMPTY_PERSON)

        store.setRecipient(recipient)
        store.setPayer('sender')

        expect(store.recipient).toEqual(recipient)
        expect(store.payer).toBe('sender')
    })

    it('keeps a change in memory when the storage refuses to save it', () => {
        const store = new DeliveryCalculatorStore()
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
        })

        expect(() => store.setRecipient(recipient)).not.toThrow()
        expect(store.recipient).toEqual(recipient)
        expect(localStorage.getItem('recipient')).toBeNull()
    })

    it('removes the previous value when the storage refuses a newer one, so a reload does not bring back old data', () => {
        const store = new DeliveryCalculatorStore()
        store.setRecipient(recipient)
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
        })

        store.setRecipient({ ...recipient, lastName: 'Петров' })

        expect(store.recipient.lastName).toBe('Петров')
        expect(localStorage.getItem('recipient')).toBeNull()
    })
})

describe('writing the draft', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('saves each change right after the setter, in the format the next reload reads', () => {
        const store = new DeliveryCalculatorStore()

        store.selectFromCity(tomsk)
        store.setRecipient(recipient)
        store.setSender(sender)
        store.setPickupAddress(address)
        store.setDeliveryAddress(address)
        store.setLeaveAtDoor(true)
        store.setPayer('sender')

        expect(localStorage.getItem('fromCity')).toBe(JSON.stringify(tomsk))
        expect(localStorage.getItem('recipient')).toBe(JSON.stringify(recipient))
        expect(localStorage.getItem('sender')).toBe(JSON.stringify(sender))
        expect(localStorage.getItem('pickupAddress')).toBe(JSON.stringify(address))
        expect(localStorage.getItem('deliveryAddress')).toBe(JSON.stringify(address))
        expect(localStorage.getItem('leaveAtDoor')).toBe('true')
        expect(localStorage.getItem('payer')).toBe('sender')

        const reloaded = new DeliveryCalculatorStore()

        expect(reloaded.fromCity).toEqual(tomsk)
        expect(reloaded.recipient).toEqual(recipient)
        expect(reloaded.sender).toEqual(sender)
        expect(reloaded.pickupAddress).toEqual(address)
        expect(reloaded.deliveryAddress).toEqual(address)
        expect(reloaded.leaveAtDoor).toBe(true)
        expect(reloaded.payer).toBe('sender')
    })

    it('writes nothing while restoring, so a saved draft stays exactly as it was', () => {
        saveValidDraft()
        const saved = { ...localStorage }

        new DeliveryCalculatorStore()

        expect({ ...localStorage }).toEqual(saved)
    })

    it('rewrites only the changed key and leaves the other saved keys alone', () => {
        saveValidDraft()
        const store = new DeliveryCalculatorStore()
        saveRaw({ sender: JSON.stringify({ ...sender, lastName: 'Из другой вкладки' }) })

        store.setRecipient({ ...recipient, middleName: 'Петрович' })

        expect(localStorage.getItem('recipient')).toBe(JSON.stringify({ ...recipient, middleName: 'Петрович' }))
        expect(localStorage.getItem('sender')).toBe(JSON.stringify({ ...sender, lastName: 'Из другой вкладки' }))
    })

    it('removes the key of a form that is emptied, a flag that is turned off and a payer set back to the receiver', () => {
        const store = new DeliveryCalculatorStore()
        store.setRecipient(recipient)
        store.setLeaveAtDoor(true)
        store.setPayer('sender')

        store.setRecipient(EMPTY_PERSON)
        store.setLeaveAtDoor(false)
        store.setPayer('receiver')

        expect(localStorage.getItem('recipient')).toBeNull()
        expect(localStorage.getItem('leaveAtDoor')).toBeNull()
        expect(localStorage.getItem('payer')).toBeNull()
    })
})
