import { useIntl } from 'react-intl'

import { CHECKOUT_TOTAL_STEPS } from './checkoutSteps'

interface StepProgressProps {
    /** 1-based checkout step. */
    step: number
}

export function StepProgress({ step }: StepProgressProps) {
    const { formatMessage } = useIntl()
    const progressPercent = (step / CHECKOUT_TOTAL_STEPS) * 100

    return (
        <div>
            <p className="pb-1 text-sm font-medium">
                {formatMessage({ id: 'common.step' }, { step, total: CHECKOUT_TOTAL_STEPS })}
            </p>

            <div className="bg-muted h-1 overflow-hidden rounded-full">
                <div className="bg-progress-bar h-full rounded-full" style={{ width: `${progressPercent}%` }} />
            </div>
        </div>
    )
}
