import type { IntlShape } from 'react-intl'
import { useIntl } from 'react-intl'

import { useStore } from '@/hooks/useStore'
import { formatAddress, formatPerson } from '@/shared/lib/order-format'
import type { AddressData, Payer, RecipientData } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import { PAYER_LABEL_KEYS } from './checkoutSteps'
import type { OrderSummaryRow } from './OrderSummaryCard'

interface OrderSummaryRowsOptions {
    /** Adds «Кто оплачивает доставку» (from the «Оплата доставки» step on). */
    includePayer?: boolean
}

/** Order values behind the summary rows: the live draft or a created order. */
export interface OrderSummaryData {
    /** Null while no tariff is selected. */
    deliveryOptionName: string | null
    recipient: RecipientData
    sender: RecipientData
    pickupAddress: AddressData
    deliveryAddress: AddressData
    fromCityName: string
    toCityName: string
    payer: Payer
}

/** Rows «Тип доставки», «Получатель», «Отправитель», both addresses and optionally the payer, in Figma order. */
export function buildOrderSummaryRows(
    data: OrderSummaryData,
    formatMessage: IntlShape['formatMessage'],
    { includePayer = false }: OrderSummaryRowsOptions = {}
): OrderSummaryRow[] {
    const fillFields = formatMessage({ id: 'common.fillFields' })
    const cityLabel = (city: string) => city && formatMessage({ id: 'address.city' }, { city })

    const rows: OrderSummaryRow[] = [
        {
            label: formatMessage({ id: 'deliveryOption.type' }),
            value: data.deliveryOptionName ?? formatMessage({ id: 'common.notSelected' }),
        },
        { label: formatMessage({ id: 'person.recipient' }), value: formatPerson(data.recipient) || fillFields },
        { label: formatMessage({ id: 'person.sender' }), value: formatPerson(data.sender) || fillFields },
        {
            label: formatMessage({ id: 'address.pickup' }),
            value: formatAddress(data.pickupAddress, cityLabel(data.fromCityName)) || fillFields,
        },
        {
            label: formatMessage({ id: 'address.delivery' }),
            value: formatAddress(data.deliveryAddress, cityLabel(data.toCityName)) || fillFields,
        },
    ]

    if (includePayer) {
        rows.push({
            label: formatMessage({ id: 'order.payer' }),
            value: formatMessage({ id: PAYER_LABEL_KEYS[data.payer] }),
        })
    }

    return rows
}

/**
 * Rows of the «Ваш заказ» card from step 5 on, built from the checkout draft.
 * Must be called from an `observer` component so the card reacts to store changes.
 */
export function useOrderSummaryRows(options: OrderSummaryRowsOptions = {}): OrderSummaryRow[] {
    const { deliveryCalculatorStore } = useStore()
    const { formatMessage } = useIntl()

    const { selectedDeliveryOption, recipient, sender, pickupAddress, deliveryAddress, fromCity, toCity, payer } =
        deliveryCalculatorStore

    return buildOrderSummaryRows(
        {
            deliveryOptionName: selectedDeliveryOption?.name ?? null,
            recipient,
            sender,
            pickupAddress,
            deliveryAddress,
            fromCityName: fromCity?.name ?? '',
            toCityName: toCity?.name ?? '',
            payer,
        },
        formatMessage,
        options
    )
}
