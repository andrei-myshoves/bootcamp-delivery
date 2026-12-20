import type { IntlShape } from 'react-intl'

import type { OrderDraftField } from '@/store/DeliveryCalculatorStore/createOrderDto'
import type { OrderSubmitError } from '@/store/DeliveryCalculatorStore/requestError'
import type { MessageId } from '@/app/i18n'

const MISSING_FIELD_KEYS: Record<OrderDraftField, MessageId> = {
    package: 'order.missingPackage',
    deliveryOption: 'order.missingDeliveryOption',
    fromCity: 'order.missingFromCity',
    toCity: 'order.missingToCity',
    recipient: 'order.missingRecipient',
    sender: 'order.missingSender',
    pickupAddress: 'order.missingPickupAddress',
    deliveryAddress: 'order.missingDeliveryAddress',
    payer: 'order.missingPayer',
}

/** Text shown above the «Продолжить» button when the order was not created. */
export function getOrderSubmitErrorMessage(error: OrderSubmitError, formatMessage: IntlShape['formatMessage']): string {
    switch (error.kind) {
        case 'missingData':
            return formatMessage(
                { id: 'order.missingData' },
                {
                    fields: error.fields.map(field => formatMessage({ id: MISSING_FIELD_KEYS[field] })).join(', '),
                }
            )
        case 'rejected':
            return error.reason
                ? formatMessage({ id: 'order.rejected' }, { reason: error.reason })
                : formatMessage({ id: 'order.rejectedWithoutReason' })
        case 'server':
            return formatMessage({ id: 'order.serverError' })
        case 'network':
            return formatMessage({ id: 'common.networkError' })
    }
}
