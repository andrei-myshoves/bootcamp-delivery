import { observer } from 'mobx-react-lite'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

import { CheckoutBreadcrumbs } from '@/components/checkout/CheckoutBreadcrumbs'
import { AddressForm } from '@/components/checkout/AddressForm'
import { OrderSummaryCard, type OrderSummaryRow } from '@/components/checkout/OrderSummaryCard'
import { StepProgress } from '@/components/checkout/StepProgress'
import { useOrderSummaryRows } from '@/components/checkout/useOrderSummaryRows'
import { Button } from '@/components/ui/button/Button'
import { useStore } from '@/hooks/useStore'

const STEP = 5

const DeliveryAddressPage = () => {
    const { deliveryCalculatorStore } = useStore()
    const navigate = useNavigate()
    const { formatMessage } = useIntl()
    const orderSummaryRows = useOrderSummaryRows()
    const { leaveAtDoor } = deliveryCalculatorStore
    const summaryRows: OrderSummaryRow[] = leaveAtDoor
        ? [
              ...orderSummaryRows,
              { label: formatMessage({ id: 'address.note' }), value: formatMessage({ id: 'address.leaveAtDoor' }) },
          ]
        : orderSummaryRows

    const handleBack = () => {
        void navigate({ to: '/pickup-address' })
    }

    const handleContinue = () => {
        void navigate({ to: '/delivery-payment' })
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

                <h1 className="text-2xl leading-8 font-bold">{formatMessage({ id: 'address.delivery' })}</h1>
            </div>

            <div className="lg:mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_482px] lg:items-start lg:gap-4">
                <div className="flex flex-col gap-4 lg:gap-6">
                    <CheckoutBreadcrumbs step={STEP} className="hidden lg:block" />

                    <h1 className="hidden text-2xl leading-8 font-bold lg:block">
                        {formatMessage({ id: 'address.delivery' })}
                    </h1>

                    <StepProgress step={STEP} />

                    <AddressForm
                        value={deliveryCalculatorStore.deliveryAddress}
                        onChange={deliveryCalculatorStore.setDeliveryAddress}
                        onBack={handleBack}
                        onContinue={handleContinue}
                        leaveAtDoor={{ checked: leaveAtDoor, onChange: deliveryCalculatorStore.setLeaveAtDoor }}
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

export default observer(DeliveryAddressPage)
