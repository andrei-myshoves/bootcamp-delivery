import { useEffect } from 'react'

import { Card } from '@/components/ui/card/Card'
import { Input } from '@/components/ui/input/Input'
import { Button } from '@/components/ui/button/Button'
import { CitySelectSheet } from '@/components/ui/city-select/CitySelectSheet'
import { FROM_POPULAR_CITIES, resolvePopularCities, TO_POPULAR_CITIES } from '@/components/ui/city-select/popularCities'
import { PackageSelectSheet } from '@/components/layout/package-select/PackageSelectSheet'
import { ReferralBanner } from '@/components/ui/referral-banner/ReferralBanner'
import { ArrowRight } from 'lucide-react'

import DesktopBanner from '@/shared/assets/DekstopBanner.webp'
import ReferralBannerHands from '@/shared/assets/ReferalBannerHands.webp'
import Envelope from '@/shared/assets/Envelope.svg'
import BoxXS from '@/shared/assets/BoxXS.svg'
import BoxS from '@/shared/assets/BoxS.svg'
import BoxM from '@/shared/assets/BoxM.svg'
import BoxL from '@/shared/assets/BoxL.svg'
import BoxXL from '@/shared/assets/BoxXL.svg'

import type { IntlShape } from 'react-intl'
import { useIntl } from 'react-intl'
import { useNavigate } from '@tanstack/react-router'
import { useStore } from '@/hooks/useStore'
import { observer } from 'mobx-react-lite'
import type { CalculationError, ReferenceDataError } from '@/store/DeliveryCalculatorStore/requestError'
import type { MessageId } from '@/app/i18n'

const packageImages = {
    envelope: Envelope,
    'box-xs': BoxXS,
    'box-s': BoxS,
    'box-m': BoxM,
    'box-l': BoxL,
    'box-xl': BoxXL,
}

/** Text shown under «Рассчитать» when the delivery calculation failed. */
function getCalculationErrorMessage(error: CalculationError, formatMessage: IntlShape['formatMessage']): string {
    switch (error.kind) {
        case 'missingPackage':
            return formatMessage({ id: 'calculator.packageRequired' })
        case 'noOptions':
            return formatMessage({ id: 'calculator.noOptions' })
        case 'rejected':
            return error.reason
                ? formatMessage({ id: 'calculator.rejected' }, { reason: error.reason })
                : formatMessage({ id: 'calculator.rejectedWithoutReason' })
        case 'server':
            return formatMessage({ id: 'calculator.serverError' })
        case 'network':
            return formatMessage({ id: 'common.networkError' })
    }
}

const getReferenceDataErrorMessage = (
    error: ReferenceDataError,
    messages: { failed: MessageId; empty: MessageId },
    formatMessage: IntlShape['formatMessage']
): string => formatMessage({ id: error.kind === 'empty' ? messages.empty : messages.failed })

const HomePage = () => {
    const { deliveryCalculatorStore } = useStore()
    const { formatMessage } = useIntl()
    const navigate = useNavigate()
    const {
        packageType,
        confirmedRoute,
        isCalculating,
        calculationError,
        cities,
        isLoadingCities,
        citiesError,
        packageTypesError,
    } = deliveryCalculatorStore
    // A package size is required: without it there is nothing to calculate, so the action is unavailable.
    const isCalculateDisabled = !packageType || !confirmedRoute || isCalculating
    const calculationErrorMessage = calculationError && getCalculationErrorMessage(calculationError, formatMessage)
    const fromPopularCities = resolvePopularCities(FROM_POPULAR_CITIES, cities, isLoadingCities)
    const toPopularCities = resolvePopularCities(TO_POPULAR_CITIES, cities, isLoadingCities)
    const referenceDataErrorMessages = [
        citiesError &&
            getReferenceDataErrorMessage(
                citiesError,
                { failed: 'calculator.citiesLoadError', empty: 'calculator.noCities' },
                formatMessage
            ),
        packageTypesError &&
            getReferenceDataErrorMessage(
                packageTypesError,
                { failed: 'calculator.packageTypesLoadError', empty: 'calculator.noPackageTypes' },
                formatMessage
            ),
    ].filter(message => message !== null)

    const handleCalculate = async () => {
        // Only this calculation's own success moves on: tariffs left from an earlier one must not.
        const isCalculated = await deliveryCalculatorStore.calculateDelivery()

        if (isCalculated) {
            void navigate({ to: '/deliverymethod' })
        }
    }

    // An error belongs to this visit: it is cleared on entry too, because a calculation still in flight when the
    // user left can set it after the page was closed.
    useEffect(() => {
        deliveryCalculatorStore.resetCalculationError()

        return deliveryCalculatorStore.resetCalculationError
    }, [deliveryCalculatorStore])

    return (
        <div className="space-y-4">
            <div className="hidden gap-4 lg:grid lg:grid-cols-2">
                <Card className="space-y-6">
                    <h2 className="text-4xl font-bold">{formatMessage({ id: 'calculator.title' })}</h2>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.from' })}</p>

                            <CitySelectSheet
                                sheetTitle={formatMessage({ id: 'calculator.where' })}
                                placeholder={formatMessage({ id: 'calculator.selectCity' })}
                                closeLabel={formatMessage({ id: 'common.close' })}
                                cities={deliveryCalculatorStore.cities}
                                value={deliveryCalculatorStore.fromCity}
                                popularCities={fromPopularCities}
                                onChange={deliveryCalculatorStore.selectFromCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.to' })}</p>

                            <CitySelectSheet
                                sheetTitle={formatMessage({ id: 'calculator.where' })}
                                placeholder={formatMessage({ id: 'calculator.selectCity' })}
                                closeLabel={formatMessage({ id: 'common.close' })}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={toPopularCities}
                                value={deliveryCalculatorStore.toCity}
                                onChange={deliveryCalculatorStore.selectToCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.size' })}</p>

                            <PackageSelectSheet
                                packages={deliveryCalculatorStore.visiblePackages}
                                value={packageType}
                                onChange={deliveryCalculatorStore.selectPackageType}
                                images={packageImages}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Button
                            size="form"
                            className="w-full"
                            onClick={handleCalculate}
                            disabled={isCalculateDisabled}
                            aria-busy={isCalculating}
                        >
                            {formatMessage({ id: 'calculator.calculate' })}
                            <ArrowRight className="size-4" />
                        </Button>

                        {calculationErrorMessage && (
                            <p role="alert" className="text-destructive text-sm">
                                {calculationErrorMessage}
                            </p>
                        )}

                        {referenceDataErrorMessages.length > 0 && (
                            <>
                                {referenceDataErrorMessages.map(message => (
                                    <p key={message} role="alert" className="text-destructive text-sm">
                                        {message}
                                    </p>
                                ))}

                                <Button
                                    variant="secondary"
                                    size="form"
                                    className="w-full"
                                    onClick={deliveryCalculatorStore.loadReferenceData}
                                >
                                    {formatMessage({ id: 'common.retry' })}
                                </Button>
                            </>
                        )}
                    </div>
                </Card>

                <Card className="overflow-hidden p-0">
                    <img
                        src={DesktopBanner}
                        alt={formatMessage({ id: 'common.brand' })}
                        className="h-full w-full translate-y-20 scale-[1.4] object-cover"
                    />
                </Card>

                <ReferralBanner
                    title={formatMessage({ id: 'promo.freeDelivery' })}
                    subtitle={formatMessage({ id: 'promo.inviteFriend' })}
                    image={ReferralBannerHands}
                    className="h-43"
                    imageClassName="right-0 bottom-0 h-[115%]"
                />

                <Card className="space-y-6 p-6">
                    <h2 className="text-2xl font-bold">{formatMessage({ id: 'tracking.title' })}</h2>

                    <div className="flex flex-col gap-4 lg:flex-row">
                        <Input
                            className="placeholder:text-input-placeholder flex-1 px-4 py-3.5 lg:text-2xl"
                            placeholder={formatMessage({ id: 'tracking.orderNumberPlaceholder' })}
                        />

                        <Button size="form">{formatMessage({ id: 'tracking.find' })}</Button>
                    </div>
                </Card>
            </div>

            <div className="space-y-4 lg:hidden">
                <Card className="p-6">
                    <h2 className="mb-6 text-2xl font-bold">{formatMessage({ id: 'calculator.title' })}</h2>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.from' })}</p>

                            <CitySelectSheet
                                sheetTitle={formatMessage({ id: 'calculator.where' })}
                                placeholder={formatMessage({ id: 'calculator.selectCity' })}
                                closeLabel={formatMessage({ id: 'common.close' })}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={fromPopularCities}
                                value={deliveryCalculatorStore.fromCity}
                                onChange={deliveryCalculatorStore.selectFromCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.to' })}</p>

                            <CitySelectSheet
                                sheetTitle={formatMessage({ id: 'calculator.where' })}
                                placeholder={formatMessage({ id: 'calculator.selectCity' })}
                                closeLabel={formatMessage({ id: 'common.close' })}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={toPopularCities}
                                value={deliveryCalculatorStore.toCity}
                                onChange={deliveryCalculatorStore.selectToCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{formatMessage({ id: 'calculator.size' })}</p>

                            <PackageSelectSheet
                                packages={deliveryCalculatorStore.visiblePackages}
                                value={packageType}
                                onChange={deliveryCalculatorStore.selectPackageType}
                                images={packageImages}
                            />
                        </div>
                    </div>

                    <div className="mt-6 space-y-2">
                        <Button
                            size="form"
                            className="w-full"
                            onClick={handleCalculate}
                            disabled={isCalculateDisabled}
                            aria-busy={isCalculating}
                        >
                            {formatMessage({ id: 'calculator.calculate' })}
                            <ArrowRight className="size-4" />
                        </Button>

                        {calculationErrorMessage && (
                            <p role="alert" className="text-destructive text-sm">
                                {calculationErrorMessage}
                            </p>
                        )}

                        {referenceDataErrorMessages.length > 0 && (
                            <>
                                {referenceDataErrorMessages.map(message => (
                                    <p key={message} role="alert" className="text-destructive text-sm">
                                        {message}
                                    </p>
                                ))}

                                <Button
                                    variant="secondary"
                                    size="form"
                                    className="w-full"
                                    onClick={deliveryCalculatorStore.loadReferenceData}
                                >
                                    {formatMessage({ id: 'common.retry' })}
                                </Button>
                            </>
                        )}
                    </div>
                </Card>

                <Card className="space-y-6 p-6">
                    <h2 className="text-2xl font-bold">{formatMessage({ id: 'tracking.title' })}</h2>

                    <Input placeholder={formatMessage({ id: 'tracking.orderNumberPlaceholder' })} />

                    <Button size="form">{formatMessage({ id: 'tracking.find' })}</Button>
                </Card>

                <ReferralBanner
                    title={formatMessage({ id: 'promo.freeDelivery' })}
                    subtitle={formatMessage({ id: 'promo.inviteFriend' })}
                    image={ReferralBannerHands}
                    className="h-22.5"
                    imageClassName="right-0 bottom-0 h-full"
                />
            </div>
        </div>
    )
}

export default observer(HomePage)
