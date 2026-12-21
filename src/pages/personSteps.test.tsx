import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import { StoreContext } from '@/app/providers/StoreProvider'
import RecipientPage from '@/pages/RecipientPage/RecipientPage'
import SenderPage from '@/pages/SenderPage/SenderPage'
import type { RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { RootStore } from '@/store/RootStore'

const router = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
    useNavigate: () => router.navigate,
}))

interface PersonStep {
    storageKey: string
    name: string
    Page: ComponentType
    nextStep: string
    personOf: (store: RootStore) => RecipientData
    setPerson: (store: RootStore, person: RecipientData) => void
}

// «Получатель» and «Отправитель» share the same rules: every case runs against both pages.
const steps: PersonStep[] = [
    {
        name: '«Получатель»',
        Page: RecipientPage,
        nextStep: '/sender',
        storageKey: 'recipient',
        personOf: store => store.deliveryCalculatorStore.recipient,
        setPerson: (store, person) => store.deliveryCalculatorStore.setRecipient(person),
    },
    {
        name: '«Отправитель»',
        Page: SenderPage,
        nextStep: '/pickup-address',
        storageKey: 'sender',
        personOf: store => store.deliveryCalculatorStore.sender,
        setPerson: (store, person) => store.deliveryCalculatorStore.setSender(person),
    },
]

describe.each(steps)('person step $name', ({ Page, nextStep, storageKey, personOf, setPerson }) => {
    let store: RootStore

    const renderPage = () =>
        render(
            <StoreContext value={store}>
                <Page />
            </StoreContext>,
            { wrapper: I18nProvider }
        )

    const fill = async (user: ReturnType<typeof userEvent.setup>, values: Partial<Record<string, string>>) => {
        for (const [label, value] of Object.entries(values)) {
            if (value) {
                await user.type(screen.getByLabelText(label), value)
            }
        }
    }

    const continueButton = () => screen.getByRole('button', { name: 'Продолжить' })

    beforeEach(() => {
        localStorage.clear()
        router.navigate.mockReset()
        store = new RootStore()
    })

    it('moves on without a middle name', async () => {
        const user = userEvent.setup()
        renderPage()

        await fill(user, { Фамилия: 'Иванов-Петров', Имя: 'Jean-Pierre', Телефон: '+7 (999) 123-45-67' })
        await user.click(continueButton())

        expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        expect(personOf(store)).toEqual({
            lastName: 'Иванов-Петров',
            firstName: 'Jean-Pierre',
            middleName: '',
            phone: '+7 (999) 123-45-67',
        })
    })

    it('requires the last name, the first name and the phone only', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.click(continueButton())

        expect(screen.getByText('Заполните фамилию')).toBeInTheDocument()
        expect(screen.getByText('Заполните имя')).toBeInTheDocument()
        expect(screen.getByText('Заполните телефон')).toBeInTheDocument()
        expect(screen.queryByText('Заполните отчество')).not.toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('rejects digits and special characters in the name, also in the optional middle name', async () => {
        const user = userEvent.setup()
        renderPage()

        await fill(user, { Фамилия: 'Иванов1', Имя: 'Иван', Отчество: 'Иванович!', Телефон: '+7 999 123 45 67' })
        await user.click(continueButton())

        expect(
            screen.getAllByText(
                'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'
            )
        ).toHaveLength(2)
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('rejects an incomplete phone and one without +7', async () => {
        const user = userEvent.setup()
        renderPage()

        await fill(user, { Фамилия: 'Иванов', Имя: 'Иван', Телефон: '+7 999 123' })
        await user.click(continueButton())

        expect(screen.getByText('Введите номер в формате +7 и 10 цифр')).toBeInTheDocument()

        await user.clear(screen.getByLabelText('Телефон'))
        await user.type(screen.getByLabelText('Телефон'), '8 999 123 45 67')
        await user.click(continueButton())

        expect(screen.getByText('Введите номер в формате +7 и 10 цифр')).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('keeps letters out of the phone', async () => {
        const user = userEvent.setup()
        renderPage()

        await user.type(screen.getByLabelText('Телефон'), '+7abc999')

        expect(screen.getByLabelText('Телефон')).toHaveValue('+7999')
    })

    it('types the name fields as text', () => {
        renderPage()

        for (const label of ['Фамилия', 'Имя', 'Отчество']) {
            expect(screen.getByLabelText(label)).toHaveProperty('type', 'text')
        }
    })

    it.each([
        'Мастер 248',
        'Андрей123',
        'Иванов2025',
        '12345',
        'Иванов@',
        'Александр!',
        'Иван+Петр',
        '---',
        '😀',
        'Ивaнов',
        'Иван-Petrov',
        'John Иванов',
    ])('explains why the last name «%s» is not accepted', async lastName => {
        const user = userEvent.setup()
        renderPage()

        await fill(user, { Фамилия: lastName, Имя: 'Иван', Телефон: '+7 999 123 45 67' })
        await user.click(continueButton())

        expect(
            screen.getByText(
                'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'
            )
        ).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it('keeps a pasted invalid name as pasted, rejects it, and moves on once it is fixed', async () => {
        const user = userEvent.setup()
        renderPage()
        await fill(user, { Фамилия: 'Иванов', Телефон: '+7 999 123 45 67' })

        await user.click(screen.getByLabelText('Имя'))
        await user.paste('Андрей123')

        // Nothing is stripped silently: the user sees exactly what was pasted and the reason it is rejected.
        expect(screen.getByLabelText('Имя')).toHaveValue('Андрей123')

        await user.click(continueButton())

        expect(
            screen.getByText(
                'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'
            )
        ).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()

        await user.clear(screen.getByLabelText('Имя'))
        await user.paste('Андрей')
        await user.click(continueButton())

        expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        expect(personOf(store).firstName).toBe('Андрей')
    })

    it('rejects an invalid name written to the store directly', async () => {
        const user = userEvent.setup()
        setPerson(store, { lastName: 'Иванов2025', firstName: 'Иван', middleName: '', phone: '+7 999 123 45 67' })
        renderPage()

        await user.click(continueButton())

        expect(
            screen.getByText(
                'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'
            )
        ).toBeInTheDocument()
        expect(router.navigate).not.toHaveBeenCalled()
    })

    it.each([
        ['broken JSON', '{"lastName": 12'],
        ['an array', '["Иванов"]'],
        [
            'fields of a wrong type',
            JSON.stringify({ lastName: 123, firstName: null, middleName: 7, phone: 79991234567 }),
        ],
    ])(
        'opens with empty fields when the saved form is %s, and lets the user fill it in again',
        async (_case, saved) => {
            const user = userEvent.setup()
            localStorage.setItem(storageKey, saved)
            store = new RootStore()
            renderPage()

            for (const label of ['Фамилия', 'Имя', 'Отчество', 'Телефон']) {
                expect(screen.getByLabelText(label)).toHaveValue('')
            }

            await fill(user, { Фамилия: 'Иванов', Имя: 'Иван', Телефон: '+7 999 123 45 67' })
            await user.click(continueButton())

            expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        }
    )

    describe('errors after «Продолжить» follow the fields as they are edited', () => {
        const NAME_INVALID =
            'Используйте только русские или только латинские буквы; части имени разделяйте одним пробелом или дефисом'
        const PHONE_INVALID = 'Введите номер в формате +7 и 10 цифр'

        it('shows nothing while typing before the first check', async () => {
            const user = userEvent.setup()
            renderPage()

            await user.type(screen.getByLabelText('Фамилия'), 'Иванов1')

            expect(screen.queryByText(NAME_INVALID)).not.toBeInTheDocument()
        })

        it('removes the error of a fixed field and keeps the errors of the others', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Фамилия'), 'Иванов')

            expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()
            expect(screen.getByText('Заполните имя')).toBeInTheDocument()
            expect(screen.getByText('Заполните телефон')).toBeInTheDocument()
        })

        it('keeps the error while the value is still invalid, with the reason that applies now', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Телефон'), '+7 999 123')

            expect(screen.queryByText('Заполните телефон')).not.toBeInTheDocument()
            expect(screen.getByText(PHONE_INVALID)).toBeInTheDocument()

            await user.type(screen.getByLabelText('Телефон'), ' 45 67')

            expect(screen.queryByText(PHONE_INVALID)).not.toBeInTheDocument()
            expect(screen.getByText('Заполните фамилию')).toBeInTheDocument()
        })

        it('shows the error again when a fixed field is broken again', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Имя'), 'Иван')
            expect(screen.queryByText('Заполните имя')).not.toBeInTheDocument()

            await user.type(screen.getByLabelText('Имя'), '1')

            expect(screen.getByText(NAME_INVALID)).toBeInTheDocument()
        })

        it('checks the optional middle name only once it is edited, and drops its error when it is cleared', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())

            await user.type(screen.getByLabelText('Отчество'), 'Иванович!')
            expect(screen.getByText(NAME_INVALID)).toBeInTheDocument()

            await user.clear(screen.getByLabelText('Отчество'))

            expect(screen.queryByText(NAME_INVALID)).not.toBeInTheDocument()
            expect(screen.getByText('Заполните фамилию')).toBeInTheDocument()
        })

        it('checks every field again on the next «Продолжить» and moves on once all are fixed', async () => {
            const user = userEvent.setup()
            renderPage()
            await user.click(continueButton())
            await user.type(screen.getByLabelText('Фамилия'), 'Иванов')

            await user.click(continueButton())

            expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()
            expect(screen.getByText('Заполните имя')).toBeInTheDocument()
            expect(screen.getByText('Заполните телефон')).toBeInTheDocument()
            expect(router.navigate).not.toHaveBeenCalled()

            await user.type(screen.getByLabelText('Имя'), 'Иван')
            await user.type(screen.getByLabelText('Телефон'), '+7 999 123 45 67')
            await user.click(continueButton())

            expect(router.navigate).toHaveBeenCalledWith({ to: nextStep })
        })
    })
})
