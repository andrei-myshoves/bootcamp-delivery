/** Checkout steps that show the mobile «Итого» panel, mapped to the i18n key of their step question. */
export const CHECKOUT_STEP_TITLE_KEYS: Partial<Record<string, string>> = {
    '/recipient': 'footer.stepRecipient',
    '/sender': 'footer.stepSender',
    '/pickup-address': 'footer.stepPickupAddress',
    '/delivery-address': 'footer.stepDeliveryAddress',
    '/delivery-payment': 'footer.stepDeliveryPayment',
}

/** Whether the page shows the fixed mobile «Итого» panel, which the page content must clear. */
export const hasCheckoutFooter = (pathname: string): boolean => CHECKOUT_STEP_TITLE_KEYS[pathname] !== undefined
