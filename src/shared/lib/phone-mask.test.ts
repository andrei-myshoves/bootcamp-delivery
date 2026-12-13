import { describe, expect, it } from 'vitest'

import { formatPhoneInput, toApiPhone } from './phone-mask'

describe('formatPhoneInput', () => {
    it.each([
        ['', ''],
        ['+', ''],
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
})

describe('toApiPhone', () => {
    it('sends the number as 8 and 10 digits, the format of the API', () => {
        expect(toApiPhone('+7 913 123 45 67')).toBe('89131234567')
    })

    it.each(['', '+7', '+7 913 123 45 6', 'abc'])('is null for an incomplete number «%s»', value => {
        expect(toApiPhone(value)).toBeNull()
    })
})
