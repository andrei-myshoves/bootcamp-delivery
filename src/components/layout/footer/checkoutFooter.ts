import type { MessageId } from '@/app/i18n'

/** Checkout steps that show the mobile «Итого» panel, mapped to the i18n key of their step question. */
export const CHECKOUT_STEP_TITLE_KEYS: Partial<Record<string, MessageId>> = {
    '/recipient': 'order.recipientQuestion',
    '/sender': 'order.senderQuestion',
    '/pickup-address': 'order.pickupQuestion',
    '/delivery-address': 'order.deliveryQuestion',
    '/delivery-payment': 'order.payerQuestion',
}

/** Whether the page shows the fixed mobile «Итого» panel, which the page content must clear. */
export const hasCheckoutFooter = (pathname: string): boolean => CHECKOUT_STEP_TITLE_KEYS[pathname] !== undefined
