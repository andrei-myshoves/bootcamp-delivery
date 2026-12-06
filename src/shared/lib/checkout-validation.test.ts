import { describe, expect, it } from 'vitest'

import {
    getAddressErrors,
    getPersonErrors,
    isAddressValid,
    isPersonValid,
    toApartmentInput,
    toPhoneInput,
} from './checkout-validation'

const person = { lastName: 'Иванов', firstName: 'Иван', middleName: 'Иванович', phone: '+7 999 123 45 67' }
const address = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }

describe('getPersonErrors', () => {
    it('accepts a complete person', () => {
        expect(getPersonErrors(person)).toEqual({ lastName: null, firstName: null, middleName: null, phone: null })
        expect(isPersonValid(person)).toBe(true)
    })

    it('accepts a person without a middle name', () => {
        expect(isPersonValid({ ...person, middleName: '' })).toBe(true)
        expect(isPersonValid({ ...person, middleName: '   ' })).toBe(true)
    })

    it.each(['Иванов', 'Александр', 'Иванов-Петров', 'Анна Мария', 'Ёлкина', 'Алёна', 'John', 'Jean-Pierre', 'Smith'])(
        'accepts the name «%s»',
        name => {
            expect(getPersonErrors({ ...person, lastName: name, firstName: name, middleName: name })).toMatchObject({
                lastName: null,
                firstName: null,
                middleName: null,
            })
        }
    )

    it.each([
        'Иванов1',
        '007',
        'Ivan_',
        'Анна!',
        'O’Brien',
        "O'Brien",
        'Иван.',
        '-',
        '- -',
        ' - ',
        'Иванов-',
        '-Иванов',
    ])('rejects the name «%s»', name => {
        expect(getPersonErrors({ ...person, lastName: name, firstName: name, middleName: name })).toMatchObject({
            lastName: 'invalid',
            firstName: 'invalid',
            middleName: 'invalid',
        })
    })

    it('requires the last and the first name, also against values of spaces only', () => {
        expect(getPersonErrors({ ...person, lastName: '', firstName: '   ' })).toMatchObject({
            lastName: 'required',
            firstName: 'required',
        })
        expect(isPersonValid({ ...person, lastName: '' })).toBe(false)
        expect(isPersonValid({ ...person, firstName: '  ' })).toBe(false)
    })

    it.each([
        ['a digit at the start', '1Иван'],
        ['a digit in the middle', 'Ив1ан'],
        ['digits at the end', 'Иванов2025'],
        ['a number after a space', 'Мастер 248'],
        ['digits only', '12345'],
        ['«@»', 'Иванов@'],
        ['«!»', 'Александр!'],
        ['«_»', 'Ivan_'],
        ['«.»', 'Иван.'],
        ['an apostrophe', "O'Brien"],
        ['«+»', 'Иван+Петр'],
        ['«=»', 'Иван='],
        ['«*»', 'Иван*'],
        ['«/»', 'Иван/Петр'],
        ['«%»', '%Иван'],
        ['an emoji alone', '😀'],
        ['an emoji after letters', 'Анна😀'],
        ['hyphens only', '---'],
        ['a lone hyphen', '-'],
        ['spaced hyphens', '- -'],
        ['a leading hyphen', '-Иванов'],
        ['a trailing hyphen', 'Иванов-'],
        ['a double hyphen', 'Jean--Pierre'],
        ['a zero-width space', 'Иван\u200b'],
    ])('rejects a name with %s, for the sender and the recipient alike', (_case, name) => {
        expect(getPersonErrors({ ...person, lastName: name, firstName: name, middleName: name })).toEqual({
            lastName: 'invalid',
            firstName: 'invalid',
            middleName: 'invalid',
            phone: null,
        })
    })

    describe('one alphabet per field', () => {
        it.each([
            'Иванов',
            'Александр',
            'Ёлкин',
            'Иванов-Петров',
            'Анна Мария',
            'Smith',
            'John',
            'Jean-Pierre',
            'John Smith',
        ])('accepts «%s»', name => {
            expect(isPersonValid({ ...person, lastName: name, firstName: name, middleName: name })).toBe(true)
        })

        it.each([
            ['a Latin letter in the middle', 'Ивaнов'],
            ['a Latin letter at the start', 'Aлександр'],
            ['a Latin letter at the end', 'Петрo'],
            ['a Cyrillic letter in a Latin name', 'Jоhn'],
            ['scripts joined by a hyphen', 'Иван-Petrov'],
            ['scripts joined by a space', 'John Иванов'],
        ])('rejects %s («%s») in every name field', (_case, name) => {
            expect(getPersonErrors({ ...person, lastName: name, firstName: name, middleName: name })).toEqual({
                lastName: 'invalid',
                firstName: 'invalid',
                middleName: 'invalid',
                phone: null,
            })
        })

        it('checks every field on its own: a Cyrillic last name and a Latin first name are fine', () => {
            expect(isPersonValid({ ...person, lastName: 'Иванов', firstName: 'John', middleName: 'Smith' })).toBe(true)
        })

        it.each(['Йошкин', 'йод', 'Ёлкин', 'Алёна'])('accepts «%s» in NFC and in NFD', name => {
            expect(isPersonValid({ ...person, lastName: name.normalize('NFC') })).toBe(true)
            expect(isPersonValid({ ...person, lastName: name.normalize('NFD') })).toBe(true)
        })

        it('rejects a combining mark that does not join into a letter, such as a stress mark', () => {
            expect(isPersonValid({ ...person, lastName: 'и\u0301ванов' })).toBe(false)
        })

        it('rejects mixed scripts also when the Cyrillic letters are decomposed', () => {
            expect(isPersonValid({ ...person, lastName: 'Йoшкин'.normalize('NFD') })).toBe(false)
        })
    })

    it('accepts Й and Ё typed as a letter plus a combining mark, and keeps the value unchanged', () => {
        const decomposed = { ...person, lastName: 'Йошкин'.normalize('NFD'), firstName: 'Алёна'.normalize('NFD') }

        expect(decomposed.lastName).not.toBe('Йошкин')
        expect(isPersonValid(decomposed)).toBe(true)
    })

    it('makes only the last and the first name required: an empty or blank middle name is fine', () => {
        expect(getPersonErrors({ ...person, lastName: '   ', firstName: '', middleName: '  ' })).toEqual({
            lastName: 'required',
            firstName: 'required',
            middleName: null,
            phone: null,
        })
    })

    it('ignores the spaces around a name', () => {
        expect(getPersonErrors({ ...person, lastName: '  Иванов ' }).lastName).toBeNull()
    })

    it.each(['+7 999 123 45 67', '+79991234567', '+7 (999) 123-45-67', ' +7 999 123 45 67 '])(
        'accepts the phone «%s»',
        phone => {
            expect(getPersonErrors({ ...person, phone }).phone).toBeNull()
        }
    )

    it.each([
        ['incomplete', '+7 999 123 45'],
        ['too long', '+7 999 123 45 678'],
        ['without +7', '8 999 123 45 67'],
        ['without the plus', '7 999 123 45 67'],
        ['with another country code', '+1 999 123 45 67'],
        ['with a second plus', '+7 +99 123 45 67'],
    ])('rejects a phone that is %s', (_case, phone) => {
        expect(getPersonErrors({ ...person, phone }).phone).toBe('invalid')
        expect(isPersonValid({ ...person, phone })).toBe(false)
    })

    it('requires the phone', () => {
        expect(getPersonErrors({ ...person, phone: '  ' }).phone).toBe('required')
    })
})

describe('getAddressErrors', () => {
    it('accepts a complete address without the optional courier note', () => {
        expect(getAddressErrors(address)).toEqual({ street: null, house: null, apartment: null })
        expect(isAddressValid(address)).toBe(true)
    })

    it.each(['12', '12А', '12а', '12A', '5/2', '10 корпус 1', '10к1', '12-14', '7 стр 2'])(
        'accepts the house «%s»',
        house => {
            expect(getAddressErrors({ ...address, house }).house).toBeNull()
        }
    )

    it.each(['-1', '-12А', '1e5', '2E3', '12e3', '1e-5', '2E-3', '1.5', '1,5', 'А12', 'корпус', '12!', '12/', '+12'])(
        'rejects the house «%s»',
        house => {
            expect(getAddressErrors({ ...address, house }).house).toBe('invalid')
            expect(isAddressValid({ ...address, house })).toBe(false)
        }
    )

    it.each(['1', '15', '120', '007'])('accepts the apartment «%s»', apartment => {
        expect(getAddressErrors({ ...address, apartment }).apartment).toBeNull()
    })

    it.each(['12А', 'кв', '-1', '1.5', '1,5', '1e3', '2E3', '1/2', '#5', '1 2'])(
        'rejects the apartment «%s»',
        apartment => {
            expect(getAddressErrors({ ...address, apartment }).apartment).toBe('invalid')
            expect(isAddressValid({ ...address, apartment })).toBe(false)
        }
    )

    it.each(['street', 'house', 'apartment'] as const)('requires the %s', field => {
        expect(getAddressErrors({ ...address, [field]: '  ' })[field]).toBe('required')
        expect(isAddressValid({ ...address, [field]: '' })).toBe(false)
    })
})

describe('input filters', () => {
    it('keeps only the characters a phone is typed with', () => {
        expect(toPhoneInput('+7 (999) 123-45-67')).toBe('+7 (999) 123-45-67')
        expect(toPhoneInput('+7 abc 999')).toBe('+7  999')
    })

    it('keeps only the digits of an apartment, leading zeros included', () => {
        expect(toApartmentInput('007')).toBe('007')
        expect(toApartmentInput('-1e3,5А')).toBe('135')
    })
})
