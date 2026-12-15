import { observer } from 'mobx-react-lite'
import { useId } from 'react'
import { Navigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import type { User } from '@/shared/api/ky/entities/auth.api'
import { formatPhoneInput } from '@/shared/lib/phone-mask'
import { cn } from '@/shared/lib/utils'

interface ProfileField {
    name: string
    labelKey: string
    value: string
    type: 'text' | 'tel' | 'email'
    desktopPlacement: string
    placeholderKey?: string
}

const getProfileFields = (user: User): ProfileField[] => [
    {
        name: 'lastname',
        labelKey: 'profile.lastName',
        value: user.lastname ?? '',
        type: 'text',
        desktopPlacement: 'lg:col-start-1 lg:row-start-1',
    },
    {
        name: 'firstname',
        labelKey: 'profile.firstName',
        value: user.firstname ?? '',
        type: 'text',
        desktopPlacement: 'lg:col-start-1 lg:row-start-2',
    },
    {
        name: 'middlename',
        labelKey: 'profile.middleName',
        value: user.middlename ?? '',
        type: 'text',
        desktopPlacement: 'lg:col-start-1 lg:row-start-3',
    },
    {
        name: 'city',
        labelKey: 'profile.city',
        value: user.city ?? '',
        type: 'text',
        desktopPlacement: 'lg:col-start-2 lg:row-start-3',
    },
    {
        name: 'phone',
        labelKey: 'profile.phone',
        value: formatPhoneInput(user.phone),
        type: 'tel',
        desktopPlacement: 'lg:col-start-2 lg:row-start-1',
    },
    {
        name: 'email',
        labelKey: 'profile.email',
        value: user.email ?? '',
        type: 'email',
        desktopPlacement: 'lg:col-start-2 lg:row-start-2',
        placeholderKey: 'profile.emailPlaceholder',
    },
]

const ProfilePage = observer(function ProfilePage() {
    const { authStore } = useStore()
    const { t } = useTranslation()
    const { user } = authStore
    const fieldIdPrefix = useId()

    if (!user) {
        return <Navigate to="/sign-in" replace />
    }

    return (
        <section className="flex w-full flex-col lg:mt-10">
            <h1 className="mb-8 text-2xl leading-8 font-bold lg:mb-6">{t('profile.title')}</h1>

            <div className="grid gap-4 lg:grid-cols-[342px_342px] lg:gap-x-10">
                {getProfileFields(user).map(field => {
                    const fieldId = `${fieldIdPrefix}-${field.name}`

                    return (
                        <div key={field.name} className={cn('flex flex-col gap-1', field.desktopPlacement)}>
                            <label htmlFor={fieldId} className="text-foreground text-sm leading-5.5 font-medium">
                                {t(field.labelKey)}
                            </label>

                            <Input
                                id={fieldId}
                                name={field.name}
                                type={field.type}
                                value={field.value}
                                placeholder={field.placeholderKey && t(field.placeholderKey)}
                                readOnly
                            />
                        </div>
                    )
                })}
            </div>

            <Button size="large" className="mt-10 w-full lg:mt-6 lg:w-85.75" disabled>
                {t('profile.update')}
            </Button>
        </section>
    )
})

export default ProfilePage
