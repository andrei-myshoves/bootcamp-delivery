import { observer } from 'mobx-react-lite'
import { Navigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import type { User } from '@/shared/api/ky/entities/auth.api'
import { formatPhoneInput } from '@/shared/lib/phone-mask'

interface ProfileField {
    name: string
    labelKey: string
    value: string
    type: 'text' | 'tel' | 'email'
    placeholderKey?: string
    className?: string
}

const MOBILE_AFTER_CITY = 'order-1 lg:order-none'

const getProfileFields = (user: User): ProfileField[] => [
    {
        name: 'lastname',
        labelKey: 'profile.lastName',
        value: user.lastname ?? '',
        type: 'text',
    },
    {
        name: 'firstname',
        labelKey: 'profile.firstName',
        value: user.firstname ?? '',
        type: 'text',
    },
    {
        name: 'middlename',
        labelKey: 'profile.middleName',
        value: user.middlename ?? '',
        type: 'text',
    },
    {
        name: 'phone',
        labelKey: 'profile.phone',
        value: formatPhoneInput(user.phone),
        type: 'tel',
        className: MOBILE_AFTER_CITY,
    },
    {
        name: 'email',
        labelKey: 'profile.email',
        value: user.email ?? '',
        type: 'email',
        placeholderKey: 'profile.emailPlaceholder',
        className: MOBILE_AFTER_CITY,
    },
    {
        name: 'city',
        labelKey: 'profile.city',
        value: user.city ?? '',
        type: 'text',
    },
]

const ProfilePage = observer(function ProfilePage() {
    const { authStore } = useStore()
    const { t } = useTranslation()
    const { user } = authStore

    if (!user) {
        return <Navigate to="/sign-in" replace />
    }

    return (
        <section className="flex w-full flex-col lg:mt-10">
            <h1 className="mb-8 text-2xl leading-8 font-bold lg:mb-6">{t('profile.title')}</h1>

            <div className="grid gap-4 lg:grid-flow-col lg:grid-cols-[342px_342px] lg:grid-rows-3 lg:gap-x-10">
                {getProfileFields(user).map(field => (
                    <div key={field.name} className={field.className}>
                        <Input
                            name={field.name}
                            type={field.type}
                            label={t(field.labelKey)}
                            value={field.value}
                            placeholder={field.placeholderKey && t(field.placeholderKey)}
                            readOnly
                        />
                    </div>
                ))}
            </div>

            <Button size="large" className="mt-10 w-full lg:mt-6 lg:w-85.75" disabled>
                {t('profile.update')}
            </Button>
        </section>
    )
})

export default ProfilePage
