import { observer } from 'mobx-react-lite'
import { BusFront, Check, ChevronLeft, ChevronRight, Plane } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { CHECKOUT_TOTAL_STEPS } from '@/components/checkout/checkoutSteps'
import { StepProgress } from '@/components/checkout/StepProgress'
import { Button } from '@/components/ui/button/Button'
import { ReferralBanner } from '@/components/ui/referral-banner/ReferralBanner'
import { useStore } from '@/hooks/useStore'
import { formatPrice } from '@/shared/lib/order-format'
import { cn } from '@/shared/lib/utils'
import type { DeliveryOption } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'

import ReferalBox1 from '@/shared/assets/ReferalBox1.webp'
import ReferalBox2 from '@/shared/assets/ReferalBox2.webp'
import ReferalBox3 from '@/shared/assets/ReferalBox3.webp'

const STEP = 1

const referralImages = [
    {
        src: ReferalBox3,
        className:
            'z-(--z-referral-banner-image-back) right-7 bottom-9 w-16 h-12 rotate-2 lg:left-60 lg:bottom-14 lg:w-27 lg:h-21',
    },
    {
        src: ReferalBox1,
        className:
            'z-(--z-referral-banner-image-middle) right-0 bottom-0 w-23 h-18 rotate-2 lg:left-65 lg:bottom-0 lg:w-38 lg:h-30',
    },
    {
        src: ReferalBox2,
        className:
            'z-(--z-referral-banner-image-front) right-2.5 bottom-10 w-12 h-9 rotate-2 lg:left-77 lg:bottom-16 lg:w-20 lg:h-16',
    },
]

/** Express first, the rest in the order the backend returned them. */
const sortExpressFirst = (options: DeliveryOption[]): DeliveryOption[] =>
    [...options].sort((a, b) => Number(b.type === 'express') - Number(a.type === 'express'))

/**
 * Step 1 «Тип доставки». Each tariff card is a single action, as the chevron in Figma shows: pressing it chooses
 * the tariff and opens the next step. Price and term are on the card, so tariffs are compared before pressing.
 * Coming back, the card of the chosen tariff is marked, and pressing another card replaces the choice.
 */
const DeliveryMethodPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()

    const { deliveryOptions, selectedDeliveryOption } = deliveryCalculatorStore
    const sortedOptions = useMemo(() => sortExpressFirst(deliveryOptions), [deliveryOptions])

    const handleBack = () => {
        void navigate({ to: '/' })
    }

    const handleChoose = (option: DeliveryOption) => {
        // The store refuses a tariff that is no longer in the current list; the step then stays open.
        if (deliveryCalculatorStore.setSelectedDeliveryOption(option)) {
            void navigate({ to: '/recipient' })
        }
    }

    return (
        <div className="w-full max-w-5xl lg:max-w-184">
            <div className="mb-6 flex items-center gap-4 lg:hidden">
                <Button
                    variant="wrapper"
                    className="bg-transparent"
                    size="icon"
                    aria-label={formatMessage({ id: 'common.back' })}
                    onClick={handleBack}
                >
                    <ChevronLeft className="size-6" />
                </Button>

                <h1 className="text-2xl leading-8 font-bold">
                    {formatMessage({ id: 'deliveryOption.shippingMethod' })}
                </h1>
            </div>

            <div className="hidden lg:mt-10 lg:mb-6 lg:flex lg:flex-col lg:gap-6">
                <CheckoutBreadcrumbs step={STEP} />

                <h1 className="text-2xl leading-8 font-bold">{formatMessage({ id: 'deliveryOption.type' })}</h1>
            </div>

            <div className="mb-4">
                <StepProgress
                    label={formatMessage({ id: 'common.step' }, { step: STEP, total: CHECKOUT_TOTAL_STEPS })}
                    step={STEP}
                />
            </div>

            <ul aria-label={formatMessage({ id: 'deliveryOption.listLabel' })} className="flex flex-col gap-2">
                {sortedOptions.map(option => {
                    const isSelected = selectedDeliveryOption?.id === option.id
                    const TariffIcon = option.type === 'express' ? Plane : BusFront
                    const days = formatMessage({ id: 'deliveryOption.days' }, { days: option.days })
                    const ariaLabelKey = isSelected ? 'deliveryOption.selectedLabel' : 'deliveryOption.label'

                    return (
                        <li key={option.id}>
                            <button
                                type="button"
                                aria-label={formatMessage(
                                    { id: ariaLabelKey },
                                    {
                                        name: option.name,
                                        price: formatPrice(option.price),
                                        days,
                                    }
                                )}
                                onClick={() => handleChoose(option)}
                                className={cn(
                                    'border-border-hard bg-background flex w-full items-center gap-2 rounded-3xl border p-4 text-left transition-colors',
                                    'hover:bg-muted active:bg-muted cursor-pointer',
                                    'focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2',
                                    isSelected && 'ring-primary ring-1 ring-inset'
                                )}
                            >
                                <span className="bg-muted flex size-12 shrink-0 items-center justify-center rounded-full">
                                    <TariffIcon className="size-5" aria-hidden />
                                </span>

                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span className="text-muted-foreground text-sm leading-5.5">{option.name}</span>
                                    <span className="text-2xl leading-8 font-medium">{formatPrice(option.price)}</span>
                                    <span className="text-muted-foreground mt-2 flex items-center justify-between gap-2 text-sm leading-5.5">
                                        <span>{days}</span>

                                        {isSelected && (
                                            <span className="text-foreground flex items-center gap-1 font-medium">
                                                <Check className="size-4" aria-hidden />
                                                {formatMessage({ id: 'deliveryOption.selected' })}
                                            </span>
                                        )}
                                    </span>
                                </span>

                                <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
                            </button>
                        </li>
                    )
                })}
            </ul>

            <ReferralBanner
                title={formatMessage({ id: 'promo.giftDelivery' })}
                subtitle={formatMessage({ id: 'promo.thirdDeliveryFree' })}
                images={referralImages}
                className="mt-2 h-28 lg:h-37"
                imageClassName="right-4 bottom-0 h-full"
            />
        </div>
    )
}

export default observer(DeliveryMethodPage)
