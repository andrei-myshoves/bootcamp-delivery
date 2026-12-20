import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import type { RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { PersonForm } from './PersonForm'

const EMPTY_PERSON: RecipientData = { lastName: '', firstName: '', middleName: '', phone: '' }
const VALID_PERSON: RecipientData = {
    lastName: 'Климов',
    firstName: 'Алексей',
    middleName: 'Алексеевич',
    phone: '+7 999 999 99 99',
}

const renderForm = (initial: RecipientData = EMPTY_PERSON) => {
    const onChange = vi.fn()
    const onBack = vi.fn()
    const onContinue = vi.fn()

    const ControlledForm = () => {
        const [value, setValue] = useState(initial)

        return (
            <PersonForm
                value={value}
                onChange={updated => {
                    onChange(updated)
                    setValue(updated)
                }}
                onBack={onBack}
                onContinue={onContinue}
            />
        )
    }

    render(<ControlledForm />, { wrapper: I18nProvider })

    return { onChange, onBack, onContinue }
}

describe('PersonForm', () => {
    it('shows every person field with its value and placeholder', () => {
        renderForm(VALID_PERSON)

        expect(screen.getByLabelText('Фамилия')).toHaveValue('Климов')
        expect(screen.getByLabelText('Имя')).toHaveValue('Алексей')
        expect(screen.getByLabelText('Отчество')).toHaveValue('Алексеевич')
        expect(screen.getByLabelText('Телефон')).toHaveValue('+7 999 999 99 99')
        expect(screen.getByLabelText('Телефон')).toHaveAttribute('type', 'tel')
        expect(screen.getByLabelText('Фамилия')).toHaveAttribute('placeholder', 'Иванов')
    })

    it('passes the whole updated value on a change and keeps only allowed phone characters', async () => {
        const user = userEvent.setup()
        const { onChange } = renderForm()

        await user.type(screen.getByLabelText('Фамилия'), 'К')
        await user.type(screen.getByLabelText('Телефон'), '7a9')

        expect(onChange).toHaveBeenCalledWith({ ...EMPTY_PERSON, lastName: 'К' })
        expect(screen.getByLabelText('Телефон')).toHaveValue('79')
    })

    it('shows the errors only after «Продолжить», links them to the fields and does not continue', async () => {
        const user = userEvent.setup()
        const { onContinue } = renderForm()

        expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Продолжить' }))

        const lastName = screen.getByLabelText('Фамилия')

        expect(screen.getByText('Заполните фамилию')).toBeInTheDocument()
        expect(screen.getByText('Заполните имя')).toBeInTheDocument()
        expect(screen.getByText('Заполните телефон')).toBeInTheDocument()
        expect(lastName).toHaveAttribute('aria-invalid', 'true')
        expect(lastName).toHaveAccessibleDescription('Заполните фамилию')
        expect(onContinue).not.toHaveBeenCalled()
    })

    it('clears the error of a fixed field and keeps the others', async () => {
        const user = userEvent.setup()
        renderForm()

        await user.click(screen.getByRole('button', { name: 'Продолжить' }))
        await user.type(screen.getByLabelText('Фамилия'), 'Климов')

        expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()
        expect(screen.getByLabelText('Фамилия')).not.toHaveAttribute('aria-invalid')
        expect(screen.getByText('Заполните имя')).toBeInTheDocument()
    })

    it('continues with a valid person and goes back with «Назад»', async () => {
        const user = userEvent.setup()
        const { onContinue, onBack } = renderForm(VALID_PERSON)

        await user.click(screen.getByRole('button', { name: 'Продолжить' }))
        await user.click(screen.getByRole('button', { name: 'Назад' }))

        expect(onContinue).toHaveBeenCalledOnce()
        expect(onBack).toHaveBeenCalledOnce()
        expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()
    })

    it('is a real form: «Продолжить» submits it and «Назад» does not', async () => {
        const user = userEvent.setup()
        const { onContinue, onBack } = renderForm()
        const continueButton = screen.getByRole('button', { name: 'Продолжить' })
        const backButton = screen.getByRole('button', { name: 'Назад' })

        expect(continueButton.closest('form')).toBeInstanceOf(HTMLFormElement)
        expect(continueButton).toHaveAttribute('type', 'submit')
        expect(backButton).toHaveAttribute('type', 'button')

        await user.click(backButton)

        expect(onBack).toHaveBeenCalledOnce()
        expect(screen.queryByText('Заполните фамилию')).not.toBeInTheDocument()
        expect(onContinue).not.toHaveBeenCalled()
    })

    it('submits with Enter in a field and continues only with a valid person', async () => {
        const user = userEvent.setup()
        const { onContinue } = renderForm()

        await user.type(screen.getByLabelText('Фамилия'), 'Климов{Enter}')

        expect(screen.getByText('Заполните имя')).toBeInTheDocument()
        expect(onContinue).not.toHaveBeenCalled()

        await user.type(screen.getByLabelText('Имя'), 'Алексей')
        await user.type(screen.getByLabelText('Телефон'), '+7 999 999 99 99{Enter}')

        expect(onContinue).toHaveBeenCalledOnce()
    })

    it('keeps the browser from submitting the form itself', () => {
        const { onContinue } = renderForm(VALID_PERSON)
        const form = screen.getByRole('button', { name: 'Продолжить' }).closest('form')

        if (!form) throw new Error('The form is not rendered')

        const submit = createEvent.submit(form)
        fireEvent(form, submit)

        expect(submit.defaultPrevented).toBe(true)
        expect(onContinue).toHaveBeenCalledOnce()
    })
})
