import { describe, expect, it } from 'vitest'

import { formatPhoneInput, getPhoneRule, toApiPhone } from './phone-mask'

describe('formatPhoneInput', () => {
    it.each([
        ['', ''],
        ['+', '+'],
        ['9', '+7 9'],
        ['913', '+7 913'],
        ['9131', '+7 913 1'],
        ['9131234567', '+7 913 123 45 67'],
        ['+7 913 123 45 67', '+7 913 123 45 67'],
        ['89131234567', '+7 913 123 45 67'],
        ['+7 (913) 123-45-67', '+7 913 123 45 67'],
        ['+7 913 123 45 678', '+7 913 123 45 67'],
        ['8', '+7'],
        ['+7 ', '+7'],
        ['+7 9abc1', '+7 91'],
    ])('shows «%s» as «%s»', (typed, shown) => {
        expect(formatPhoneInput(typed)).toBe(shown)
    })

    it('keeps an operator code starting with 8 once +7 is shown', () => {
        expect(formatPhoneInput('+7 812')).toBe('+7 812')
    })

    it('keeps the operator code 48 of a Russian number', () => {
        expect(formatPhoneInput('+7 48')).toBe('+7 48')
        expect(formatPhoneInput('4851234567')).toBe('+7 485 123 45 67')
    })

    it.each([
        ['+4', '+4'],
        ['+48', '+48'],
        ['+48 5', '+48 5'],
        ['+48512', '+48 512'],
        ['+48512345678', '+48 512 345 678'],
        ['+48 (512) 345-678', '+48 512 345 678'],
        ['+48 512 345 6789', '+48 512 345 678'],
    ])('shows the Polish «%s» as «%s»', (typed, shown) => {
        expect(formatPhoneInput(typed)).toBe(shown)
    })

    it.each([
        ['+9', '+7 9'],
        ['+49', '+7 49'],
        ['+9131234567', '+7 913 123 45 67'],
    ])('keeps every digit after a + that does not start +7 or +48: «%s» as «%s»', (typed, shown) => {
        expect(formatPhoneInput(typed)).toBe(shown)
    })

    it.each([
        ['a Russian number after the field was cleared to +', '+', '9131234567', '+7 913 123 45 67'],
        ['a Russian number from an empty field', '', '9131234567', '+7 913 123 45 67'],
        ['+7 and a Russian number', '', '+79131234567', '+7 913 123 45 67'],
    ])('lets %s be typed one character at a time', (_case, start, typed, shown) => {
        let value = start

        for (const char of typed) {
            value = formatPhoneInput(value + char)
        }

        expect(value).toBe(shown)
    })

    it('lets +48 be typed one character at a time', () => {
        let shown = ''

        for (const char of '+48512345678') {
            shown = formatPhoneInput(shown + char)
        }

        expect(shown).toBe('+48 512 345 678')
    })
})

describe('toApiPhone', () => {
    it('sends the number as 8 and 10 digits, the format of the API', () => {
        expect(toApiPhone('+7 913 123 45 67')).toBe('89131234567')
    })

    it('sends a Polish number as +48 and 9 digits, the format the API accepted', () => {
        expect(toApiPhone('+48 512 345 678')).toBe('+48512345678')
    })

    it.each(['', '+7', '+7 913 123 45 6', 'abc', '+', '+4', '+48', '+48 512 345 67'])(
        'is null for an incomplete number «%s»',
        value => {
            expect(toApiPhone(value)).toBeNull()
        }
    )
})

describe('getPhoneRule', () => {
    it.each([
        ['', { countryCode: '7', length: 10 }],
        ['+7 913', { countryCode: '7', length: 10 }],
        ['+48 512', { countryCode: '48', length: 9 }],
        ['+4', { countryCode: '48', length: 9 }],
        ['+49', { countryCode: '7', length: 10 }],
    ])('describes «%s» as %o', (value, rule) => {
        expect(getPhoneRule(value)).toEqual(rule)
    })
})
