import { useMemo } from 'react'
import { useIntl } from 'react-intl'
import { useLocation, useNavigate } from '@tanstack/react-router'

import { Calculator, History, User } from 'lucide-react'

import { ButtonsGroup } from '@/components/ui/buttons-group/ButtonsGroup'
import { formatPrice } from '@/shared/lib/order-format'
import { cn } from '@/shared/lib/utils'
import { useStore } from '@/hooks/useStore'

import { CHECKOUT_STEP_TITLE_KEYS } from './checkoutFooter'

interface FooterProps {
    className?: string
}

const PATHS_WITHOUT_FOOTER = new Set([
    '/deliverymethod',
    '/order-review',
    '/order-success',
    '/sign-in',
    '/sign-in/code',
])

const FALLBACK_TOTAL_IN_KOPECKS = 25_000

export function Footer({ className }: FooterProps) {
    const { formatMessage } = useIntl()
    const { pathname } = useLocation()
    const navigate = useNavigate()
    const { deliveryCalculatorStore } = useStore()

    const options = useMemo(
        () => [
            {
                value: '/',
                testId: 'footer-tab-calculate',
                label: (
                    <>
                        <Calculator size={20} />
                        <span>{formatMessage({ id: 'navigation.calculate' })}</span>
                    </>
                ),
            },
            {
                value: '/history',
                testId: 'footer-tab-history',
                label: (
                    <>
                        <History size={20} />
                        <span>{formatMessage({ id: 'navigation.history' })}</span>
                    </>
                ),
            },
            {
                value: '/profile',
                testId: 'footer-tab-profile',
                label: (
                    <>
                        <User size={20} />
                        <span>{formatMessage({ id: 'navigation.profile' })}</span>
                    </>
                ),
            },
        ],
        [formatMessage]
    )

    if (PATHS_WITHOUT_FOOTER.has(pathname)) {
        return null
    }

    const stepTitleKey = CHECKOUT_STEP_TITLE_KEYS[pathname]

    if (stepTitleKey) {
        const totalPrice = deliveryCalculatorStore.selectedDeliveryOption?.price ?? FALLBACK_TOTAL_IN_KOPECKS

        const stepTitle = formatMessage({ id: stepTitleKey })

        return (
            // Layout reserves --checkout-footer-height under the page content, so «Продолжить» can always be scrolled
            // clear of the panel; index.css (data-checkout-footer) keeps a field above it when the browser scrolls a
            // focused field into view. The panel never hides on focus: a reappearing panel would swallow the tap.
            <footer data-checkout-footer className={cn('fixed inset-x-0 bottom-0 z-(--z-footer) lg:hidden', className)}>
                <div className="min-h-(--checkout-footer-height) rounded-t-[20px] bg-[#FBFBFB] p-4 shadow-[0_-1px_47.3px_rgba(0,0,0,0.06)]">
                    <div className="flex items-center justify-between text-2xl leading-10 font-medium">
                        <span>{formatMessage({ id: 'common.total' })}</span>
                        <span>{formatMessage({ id: 'common.priceFrom' }, { price: formatPrice(totalPrice) })}</span>
                    </div>

                    <div className="mt-2 flex h-13.5 items-center justify-center rounded-full bg-[#F3F3F3] text-sm">
                        {stepTitle}
                    </div>
                </div>
            </footer>
        )
    }

    return (
        <footer className={cn('fixed inset-x-4 bottom-4 z-(--z-footer) lg:hidden', className)}>
            <ButtonsGroup
                value={pathname}
                onValueChange={value => navigate({ to: value })}
                options={options}
                className="border-border-hard bg-background w-full rounded-full border shadow-sm"
                indicatorClassName="bg-green-500"
                activeButtonClassName="text-white"
                buttonClassName="flex flex-col items-center gap-1 py-2 text-xs font-medium"
            />
        </footer>
    )
}
