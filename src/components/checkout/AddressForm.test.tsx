import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/app/providers/I18nProvider'
import type { AddressData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { AddressForm } from './AddressForm'

const EMPTY_ADDRESS: AddressData = { street: '', house: '', apartment: '', courierNote: '' }
const VALID_ADDRESS: AddressData = { street: 'Новорогожская', house: '24', apartment: '17', courierNote: '' }

const renderForm = ({ initial = EMPTY_ADDRESS, withLeaveAtDoor = false } = {}) => {
    const onChange = vi.fn()
    const onBack = vi.fn()
    const onContinue = vi.fn()
    const onLeaveAtDoorChange = vi.fn()

    const ControlledForm = () => {
        const [value, setValue] = useState(initial)
        const [leaveAtDoor, setLeaveAtDoor] = useState(false)

        return (
            <AddressForm
                value={value}
                onChange={updated => {
                    onChange(updated)
                    setValue(updated)
                }}
                onBack={onBack}
                onContinue={onContinue}
                leaveAtDoor={
                    withLeaveAtDoor
                        ? {
                              checked: leaveAtDoor,
                              onChange: checked => {
                                  onLeaveAtDoorChange(checked)
                                  setLeaveAtDoor(checked)
                              },
                          }
                        : undefined
                }
            />
        )
    }

    render(<ControlledForm />, { wrapper: I18nProvider })

    return { onChange, onBack, onContinue, onLeaveAtDoorChange }
}

describe('AddressForm', () => {
    it('shows every address field with its value', () => {
        renderForm({ initial: { ...VALID_ADDRESS, courierNote: 'Домофон 17' } })

        expect(screen.getByLabelText('Улица')).toHaveValue('Новорогожская')
        expect(screen.getByLabelText('Дом')).toHaveValue('24')
        expect(screen.getByLabelText('Квартира')).toHaveValue('17')
        expect(screen.getByLabelText('Заметка для курьера')).toHaveValue('Домофон 17')
    })

    it('passes the whole updated value on a change and keeps only digits in the apartment', async () => {
        const user = userEvent.setup()
        const { onChange } = renderForm()

        await user.type(screen.getByLabelText('Улица'), 'Л')
        await user.type(screen.getByLabelText('Квартира'), '1а2')

        expect(onChange).toHaveBeenCalledWith({ ...EMPTY_ADDRESS, street: 'Л' })
        expect(screen.getByLabelText('Квартира')).toHaveValue('12')
    })

    it('shows the errors after «Продолжить», clears a fixed one and never marks the courier note', async () => {
        const user = userEvent.setup()
        const { onContinue } = renderForm()

        await user.click(screen.getByRole('button', { name: 'Продолжить' }))

        expect(screen.getByLabelText('Улица')).toHaveAccessibleDescription('Заполните улицу')
        expect(screen.getByText('Заполните дом')).toBeInTheDocument()
        expect(screen.getByLabelText('Заметка для курьера')).not.toHaveAttribute('aria-invalid')
        expect(onContinue).not.toHaveBeenCalled()

        await user.type(screen.getByLabelText('Улица'), 'Новорогожская')
        await user.type(screen.getByLabelText('Заметка для курьера'), 'Домофон')

        expect(screen.queryByText('Заполните улицу')).not.toBeInTheDocument()
        expect(screen.getByText('Заполните дом')).toBeInTheDocument()
    })

    it('continues with a valid address and goes back with «Назад»', async () => {
        const user = userEvent.setup()
        const { onContinue, onBack } = renderForm({ initial: VALID_ADDRESS })

        await user.click(screen.getByRole('button', { name: 'Продолжить' }))
        await user.click(screen.getByRole('button', { name: 'Назад' }))

        expect(onContinue).toHaveBeenCalledOnce()
        expect(onBack).toHaveBeenCalledOnce()
    })

    it('has no «leave at the door» option unless the step offers it', () => {
        renderForm()

        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
        expect(screen.queryByText('Оставить заказ у двери')).not.toBeInTheDocument()
    })

    it('offers «leave at the door» with its hint and reports the choice', async () => {
        const user = userEvent.setup()
        const { onLeaveAtDoorChange } = renderForm({ withLeaveAtDoor: true })
        const checkbox = screen.getByRole('checkbox', { name: 'Оставить заказ у двери' })

        expect(checkbox).not.toBeChecked()
        expect(screen.getByRole('button', { name: 'Что такое бесконтактная доставка' })).toBeInTheDocument()

        await user.click(checkbox)

        expect(onLeaveAtDoorChange).toHaveBeenCalledWith(true)
        expect(checkbox).toBeChecked()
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
        expect(screen.queryByText('Заполните улицу')).not.toBeInTheDocument()
        expect(onContinue).not.toHaveBeenCalled()
    })

    it('submits with Enter in a field and continues only with a valid address', async () => {
        const user = userEvent.setup()
        const { onContinue } = renderForm({ initial: { ...VALID_ADDRESS, apartment: '' } })

        await user.type(screen.getByLabelText('Улица'), '{Enter}')

        expect(screen.getByText('Заполните квартиру')).toBeInTheDocument()
        expect(onContinue).not.toHaveBeenCalled()

        await user.type(screen.getByLabelText('Квартира'), '17{Enter}')

        expect(onContinue).toHaveBeenCalledOnce()
    })

    it('does not submit the form when «leave at the door» is toggled', async () => {
        const user = userEvent.setup()
        const { onContinue, onLeaveAtDoorChange } = renderForm({ withLeaveAtDoor: true })

        await user.click(screen.getByRole('checkbox', { name: 'Оставить заказ у двери' }))

        expect(onLeaveAtDoorChange).toHaveBeenCalledWith(true)
        expect(onContinue).not.toHaveBeenCalled()
        expect(screen.queryByText('Заполните улицу')).not.toBeInTheDocument()
    })

    it('keeps the browser from submitting the form itself', () => {
        const { onContinue } = renderForm({ initial: VALID_ADDRESS })
        const form = screen.getByRole('button', { name: 'Продолжить' }).closest('form')

        if (!form) throw new Error('The form is not rendered')

        const submit = createEvent.submit(form)
        fireEvent(form, submit)

        expect(submit.defaultPrevented).toBe(true)
        expect(onContinue).toHaveBeenCalledOnce()
    })
})
