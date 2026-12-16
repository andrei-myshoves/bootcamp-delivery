import { useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button/Button'

export function ProfilePagePending() {
    const { t } = useTranslation()

    return (
        <section className="flex w-full flex-col lg:mt-10">
            <h1 className="mb-8 text-2xl leading-8 font-bold lg:mb-6">{t('profile.title')}</h1>

            <p role="status" className="text-muted-foreground text-sm">
                {t('profile.loading')}
            </p>
        </section>
    )
}

export function ProfilePageError() {
    const { t } = useTranslation()
    const router = useRouter()

    const handleRetry = () => {
        void router.invalidate()
    }

    return (
        <section className="flex w-full flex-col lg:mt-10">
            <h1 className="mb-8 text-2xl leading-8 font-bold lg:mb-6">{t('profile.title')}</h1>

            <p role="alert" className="text-destructive text-sm">
                {t('profile.loadError')}
            </p>

            <Button type="button" size="large" className="mt-6 w-full lg:w-85.75" onClick={handleRetry}>
                {t('profile.retry')}
            </Button>
        </section>
    )
}
