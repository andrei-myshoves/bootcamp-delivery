import { isHTTPError, isNetworkError, isTimeoutError } from 'ky'

import type { OrderDraftField } from './createOrderDto'

/** Why a request to the delivery API failed. Shared by the order and the delivery calculation. */
export type RequestError =
    /** The backend rejected the data (4xx or `success: false`); `reason` is its own explanation or null. */
    | { kind: 'rejected'; reason: string | null }
    /** 5xx or a response without the expected data. */
    | { kind: 'server' }
    /** No response: offline, DNS, CORS or timeout. */
    | { kind: 'network' }

/** Why an order was not created. The store keeps the kind; the page turns it into a message. */
export type OrderSubmitError =
    /** The draft lacks required values; no request was sent. */
    { kind: 'missingData'; fields: OrderDraftField[] } | RequestError

export type CalculationError = { kind: 'missingPackage' } | { kind: 'noOptions' } | RequestError

export type ReferenceDataError = { kind: 'empty' } | RequestError

const HTTP_SERVER_ERROR_MIN_STATUS = 500

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Reads the backend's explanation: `reason` of `DeliverResponse` or `message` of a validation error; null if none. */
export function getBackendReason(body: unknown): string | null {
    if (!isRecord(body)) {
        return null
    }

    const { reason, message } = body

    if (typeof reason === 'string' && reason.trim()) {
        return reason
    }

    if (typeof message === 'string' && message.trim()) {
        return message
    }

    if (Array.isArray(message)) {
        const messages = message.filter((item): item is string => typeof item === 'string')

        return messages.length > 0 ? messages.join('. ') : null
    }

    return null
}

/** Classifies an error thrown by a delivery API request (order or calculation). */
export function toRequestError(error: unknown): RequestError {
    if (isHTTPError(error)) {
        if (error.response.status >= HTTP_SERVER_ERROR_MIN_STATUS) {
            return { kind: 'server' }
        }

        return { kind: 'rejected', reason: getBackendReason(error.data) }
    }

    if (isNetworkError(error) || isTimeoutError(error) || error instanceof TypeError) {
        return { kind: 'network' }
    }

    return { kind: 'server' }
}
