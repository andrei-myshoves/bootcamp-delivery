import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { AddressForm } from '@/components/checkout/AddressForm'
import { OrderSummaryCard } from '@/components/checkout/OrderSummaryCard'
import { StepProgress } from '@/components/checkout/StepProgress'
import { useOrderSummaryRows } from '@/components/checkout/useOrderSummaryRows'
import { Button } from '@/components/ui/button/Button'
import { useStore } from '@/hooks/useStore'

const STEP = 4

const PickupAddressPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const orderSummaryRows = useOrderSummaryRows()
    const summaryRows = orderSummaryRows.slice(0, STEP)

    const handleBack = () => {
        void navigate({ to: '/sender' })
    }

    const handleContinue = () => {
        void navigate({ to: '/delivery-address' })
    }

    return (
        <div className="w-full">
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

                <h1 className="text-2xl leading-8 font-bold">{formatMessage({ id: 'address.pickup' })}</h1>
            </div>

            <div className="lg:mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_482px] lg:items-start lg:gap-4">
                <div className="flex flex-col gap-4 lg:gap-6">
                    <CheckoutBreadcrumbs step={STEP} className="hidden lg:block" />

                    <h1 className="hidden text-2xl leading-8 font-bold lg:block">
                        {formatMessage({ id: 'address.pickup' })}
                    </h1>

                    <StepProgress step={STEP} />

                    <AddressForm
                        value={deliveryCalculatorStore.pickupAddress}
                        onChange={deliveryCalculatorStore.setPickupAddress}
                        onBack={handleBack}
                        onContinue={handleContinue}
                    />
                </div>

                <OrderSummaryCard
                    title={formatMessage({ id: 'order.summary' })}
                    rows={summaryRows}
                    className="hidden lg:flex"
                />
            </div>
        </div>
    )
}

export default observer(PickupAddressPage)
