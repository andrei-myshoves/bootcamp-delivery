import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { LOCALE, messages, type MessageId } from './i18n'

const intl = createIntl({ locale: LOCALE, messages })

const messageIds = Object.keys(messages) as MessageId[]

const SHARED_TEXT_IDS: readonly (readonly [MessageId, MessageId, ...MessageId[]])[] = [
    ['auth.code', 'auth.codePlaceholder'],
    ['navigation.profile', 'profile.title'],
    ['order.number', 'tracking.orderNumberPlaceholder'],
    ['person.email', 'person.emailPlaceholder'],
]

const sources = Object.values(
    import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/app/i18n.ts', '!**/*.test.{ts,tsx}', '!**/*.stories.tsx'], {
        query: '?raw',
        import: 'default',
        eager: true,
    })
).join('\n')

const sortGroups = (groups: readonly (readonly string[])[]): string[][] =>
    groups.map(ids => [...ids].sort()).sort((a, b) => a.join().localeCompare(b.join()))

const groupsOfEqualTexts = (dictionary: Readonly<Record<string, string>>): string[][] => {
    const idsByText = new Map<string, string[]>()

    for (const [id, text] of Object.entries(dictionary)) {
        idsByText.set(text, [...(idsByText.get(text) ?? []), id])
    }

    return sortGroups([...idsByText.values()].filter(ids => ids.length > 1))
}

const placeholderValuesOf = (message: string): Record<string, number> =>
    Object.fromEntries([...message.matchAll(/\{(\w+)/g)].map(([, name]) => [name, 2]))

describe('i18n dictionary', () => {
    it.each(messageIds)('formats «%s» as a valid ICU message', id => {
        const errors: unknown[] = []
        const strictIntl = createIntl({ locale: LOCALE, messages, onError: error => errors.push(error) })

        const text = strictIntl.formatMessage({ id }, placeholderValuesOf(messages[id]))

        expect(errors).toEqual([])
        expect(text).not.toBe(id)
        expect(text.trim()).not.toBe('')
    })

    it('shares a text between ids only where SHARED_TEXT_IDS allows it', () => {
        expect(groupsOfEqualTexts(messages)).toEqual(sortGroups(SHARED_TEXT_IDS))
    })

    it('reports copies of one text under different ids, such as recipient and sender fields', () => {
        const dictionary = { 'recipient.lastName': 'Фамилия', 'sender.lastName': 'Фамилия', 'person.firstName': 'Имя' }

        expect(groupsOfEqualTexts(dictionary)).toEqual([['recipient.lastName', 'sender.lastName']])
    })

    it('reports no group when every id has its own text', () => {
        expect(groupsOfEqualTexts({ 'person.lastName': 'Фамилия', 'person.firstName': 'Имя' })).toEqual([])
    })

    it('uses every message outside the dictionary', () => {
        const unused = messageIds.filter(id => !sources.includes(`'${id}'`) && !sources.includes(`"${id}"`))

        expect(unused).toEqual([])
    })

    it.each([
        [0, '0 рабочих дней'],
        [1, '1 рабочий день'],
        [3, '3 рабочих дня'],
        [13, '13 рабочих дней'],
        [24, '24 рабочих дня'],
        [101, '101 рабочий день'],
        [111, '111 рабочих дней'],
        [1.5, '1,5 рабочего дня'],
    ])('declines a delivery term of %s days as «%s»', (days, text) => {
        expect(intl.formatMessage({ id: 'deliveryOption.days' }, { days })).toBe(text)
    })
})
