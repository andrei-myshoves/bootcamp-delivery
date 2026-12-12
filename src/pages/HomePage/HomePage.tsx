import { useEffect } from 'react'

import { Card } from '@/components/ui/card/Card'
import { Input } from '@/components/ui/input/Input'
import { Button } from '@/components/ui/button/Button'
import { CitySelectSheet } from '@/components/ui/city-select/CitySelectSheet'
import { PackageSelectSheet } from '@/components/layout/package-select/PackageSelectSheet'
import { ReferralBanner } from '@/components/ui/referral-banner/ReferralBanner'
import { ArrowRight } from 'lucide-react'

import DesktopBanner from '@/shared/assets/DekstopBanner.webp'
import ReferralBannerHands from '@/shared/assets/ReferalBannerHands.webp'
import Envelope from '@/shared/assets/Envelope.svg'
import BoxXS from '@/shared/assets/Box XS.svg'
import BoxS from '@/shared/assets/Box S.svg'
import BoxM from '@/shared/assets/Box M.svg'
import BoxL from '@/shared/assets/Box L.svg'
import BoxXL from '@/shared/assets/Box XL.svg'

import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { useStore } from '@/hooks/useStore'
import { observer } from 'mobx-react-lite'
import type { RequestError } from '@/store/DeliveryCalculatorStore/requestError'

const packageImages = {
    envelope: Envelope,
    'box-xs': BoxXS,
    'box-s': BoxS,
    'box-m': BoxM,
    'box-l': BoxL,
    'box-xl': BoxXL,
}

/** Text shown under «Рассчитать» when the delivery calculation failed. */
function getCalculationErrorMessage(error: RequestError, t: TFunction): string {
    switch (error.kind) {
        case 'rejected':
            return error.reason
                ? t('calculator.errors.rejected', { reason: error.reason })
                : t('calculator.errors.rejectedWithoutReason')
        case 'server':
            return t('calculator.errors.server')
        case 'network':
            return t('calculator.errors.network')
    }
}

const HomePage = () => {
    const { deliveryCalculatorStore } = useStore()
    const { t } = useTranslation()
    const navigate = useNavigate()
    const { packageType, isCalculating, calculationError } = deliveryCalculatorStore
    // A package size is required: without it there is nothing to calculate, so the action is unavailable.
    const isCalculateDisabled = !packageType || isCalculating
    const calculationErrorMessage = calculationError && getCalculationErrorMessage(calculationError, t)

    const handleCalculate = async () => {
        // Only this calculation's own success moves on: tariffs left from an earlier one must not.
        const isCalculated = await deliveryCalculatorStore.calculateDelivery()

        if (isCalculated) {
            void navigate({ to: '/deliverymethod' })
        }
    }

    useEffect(() => {
        void deliveryCalculatorStore.fetchCities()
        void deliveryCalculatorStore.fetchPackageTypes()
    }, [deliveryCalculatorStore])

    // An error belongs to this visit: it is cleared on entry too, because a calculation still in flight when the
    // user left can set it after the page was closed.
    useEffect(() => {
        deliveryCalculatorStore.resetCalculationError()

        return deliveryCalculatorStore.resetCalculationError
    }, [deliveryCalculatorStore])

    return (
        <div className="space-y-4">
            {/* Desktop */}
            <div className="hidden gap-4 lg:grid lg:grid-cols-2">
                <Card className="space-y-6">
                    <h2 className="text-4xl font-bold">{t('calculator.title')}</h2>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.from')}</p>

                            <CitySelectSheet
                                sheetTitle={t('calculator.where')}
                                placeholder={t('calculator.selectCity')}
                                cities={deliveryCalculatorStore.cities}
                                value={deliveryCalculatorStore.fromCity}
                                popularCities={deliveryCalculatorStore.fromPopularCities}
                                onChange={deliveryCalculatorStore.selectFromCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.to')}</p>

                            <CitySelectSheet
                                sheetTitle={t('calculator.where')}
                                placeholder={t('calculator.selectCity')}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={deliveryCalculatorStore.toPopularCities}
                                value={deliveryCalculatorStore.toCity}
                                onChange={deliveryCalculatorStore.selectToCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.size')}</p>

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
                            {t('calculator.calculate')}
                            <ArrowRight className="size-4" />
                        </Button>

                        {calculationErrorMessage && (
                            <p role="alert" className="text-destructive text-sm">
                                {calculationErrorMessage}
                            </p>
                        )}
                    </div>
                </Card>

                <Card className="overflow-hidden p-0">
                    <img
                        src={DesktopBanner}
                        alt="Delivery"
                        className="h-full w-full translate-y-20 scale-[1.4] object-cover"
                    />
                </Card>

                <ReferralBanner
                    title={t('referralBanner.freeDelivery')}
                    subtitle={t('referralBanner.inviteFriend')}
                    image={ReferralBannerHands}
                    className="h-43"
                    imageClassName="right-0 bottom-0 h-[115%]"
                />

                <Card className="space-y-6 p-6">
                    <h2 className="text-2xl font-bold">{t('trackParcel.title')}</h2>

                    <div className="flex flex-col gap-4 lg:flex-row">
                        <Input
                            className="placeholder:text-input-placeholder flex-1 px-4 py-3.5 lg:text-2xl"
                            placeholder={t('trackParcel.placeholder')}
                        />

                        <Button size="form">{t('trackParcel.find')}</Button>
                    </div>
                </Card>
            </div>

            {/* Mobile */}
            <div className="space-y-4 lg:hidden">
                <Card className="p-6">
                    <h2 className="mb-6 text-2xl font-bold">{t('calculator.title')}</h2>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.from')}</p>

                            <CitySelectSheet
                                sheetTitle={t('calculator.where')}
                                placeholder={t('calculator.selectCity')}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={deliveryCalculatorStore.fromPopularCities}
                                value={deliveryCalculatorStore.fromCity}
                                onChange={deliveryCalculatorStore.selectFromCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.to')}</p>

                            <CitySelectSheet
                                sheetTitle={t('calculator.where')}
                                placeholder={t('calculator.selectCity')}
                                cities={deliveryCalculatorStore.cities}
                                popularCities={deliveryCalculatorStore.toPopularCities}
                                value={deliveryCalculatorStore.toCity}
                                onChange={deliveryCalculatorStore.selectToCity}
                            />
                        </div>

                        <div className="space-y-2">
                            <p className="text-sm font-medium">{t('calculator.size')}</p>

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
                            {t('calculator.calculate')}
                            <ArrowRight className="size-4" />
                        </Button>

                        {calculationErrorMessage && (
                            <p role="alert" className="text-destructive text-sm">
                                {calculationErrorMessage}
                            </p>
                        )}
                    </div>
                </Card>

                <Card className="space-y-6 p-6">
                    <h2 className="text-2xl font-bold">{t('trackParcel.title')}</h2>

                    <Input placeholder={t('trackParcel.placeholder')} />

                    <Button size="form">{t('trackParcel.find')}</Button>
                </Card>

                <ReferralBanner
                    title={t('referralBanner.freeDelivery')}
                    subtitle={t('referralBanner.inviteFriend')}
                    image={ReferralBannerHands}
                    className="h-22.5"
                    imageClassName="right-0 bottom-0 h-full"
                />
            </div>
        </div>
    )
}

export default observer(HomePage)
