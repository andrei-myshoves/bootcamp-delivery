import { beforeEach, describe, expect, it } from 'vitest'

import { isPersonValid } from '@/shared/lib/checkout-validation'
import { DeliveryCalculatorStore } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { readStoredJson, toRecipientData } from './storedDraft'

const recipient = { lastName: 'Климов', firstName: 'Алексей', middleName: '', phone: '+7 999 999 99 99' }
const sender = { lastName: 'Smith', firstName: 'John', middleName: '', phone: '+7 999 123 45 67' }
const address = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }
const option = { id: 'express', price: 78000, days: 1, name: 'Экспресс-доставка', type: 'express' }
const tomsk = { id: '5', name: 'Томск', latitude: 56.4847, longitude: 84.9482 }
const EMPTY_PERSON = { lastName: '', firstName: '', middleName: '', phone: '' }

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

        expect(store.fromCity.name).toBe('Москва')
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

    it('does not clear localStorage or other keys while reading', () => {
        saveValidDraft()
        saveRaw({ recipient: '{broken' })

        new DeliveryCalculatorStore()

        expect(localStorage.getItem('recipient')).toBe('{broken')
        expect(localStorage.getItem('sender')).toBe(JSON.stringify(sender))
    })
})

describe('readStoredJson', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('is null for a missing key and for broken JSON', () => {
        expect(readStoredJson('missing')).toBeNull()

        localStorage.setItem('broken', '{')

        expect(readStoredJson('broken')).toBeNull()
    })

    it('returns the parsed value for the caller to check', () => {
        localStorage.setItem('value', '{"a":1}')

        expect(readStoredJson('value')).toEqual({ a: 1 })
    })
})

describe('toRecipientData', () => {
    it('is null for anything but an object', () => {
        for (const value of [null, 'Климов', 42, ['Климов'], true]) {
            expect(toRecipientData(value)).toBeNull()
        }
    })
})
