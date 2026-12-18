import { type ChangeEvent, type FormEvent, useId, useState } from 'react'
import { Observer } from 'mobx-react-lite'
import { getRouteApi, useRouter } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useFieldErrors } from '@/components/checkout/useFieldErrors'
import { Button } from '@/components/ui/button/Button'
import { Input } from '@/components/ui/input/Input'
import { useStore } from '@/hooks/useStore'
import type { ProfileFields } from '@/shared/api/ky/entities/auth.api'
import { getProfileErrors, isProfileValid, type ProfileErrors } from '@/shared/lib/checkout-validation'
import { formatPhoneInput } from '@/shared/lib/phone-mask'
import { cn } from '@/shared/lib/utils'
import type { RequestError } from '@/store/DeliveryCalculatorStore/requestError'

type ProfileFieldName = keyof ProfileFields | 'phone'

interface ProfileFieldConfig {
    name: ProfileFieldName
    labelKey: string
    type: 'text' | 'tel' | 'email'
    desktopPlacement: string
    placeholderKey?: string
}

const PROFILE_FIELDS: ProfileFieldConfig[] = [
    { name: 'lastname', labelKey: 'profile.lastName', type: 'text', desktopPlacement: 'lg:col-start-1 lg:row-start-1' },
    {
        name: 'firstname',
        labelKey: 'profile.firstName',
        type: 'text',
        desktopPlacement: 'lg:col-start-1 lg:row-start-2',
    },
    {
        name: 'middlename',
        labelKey: 'profile.middleName',
        type: 'text',
        desktopPlacement: 'lg:col-start-1 lg:row-start-3',
    },
    { name: 'city', labelKey: 'profile.city', type: 'text', desktopPlacement: 'lg:col-start-2 lg:row-start-3' },
    { name: 'phone', labelKey: 'profile.phone', type: 'tel', desktopPlacement: 'lg:col-start-2 lg:row-start-1' },
    {
        name: 'email',
        labelKey: 'profile.email',
        type: 'email',
        desktopPlacement: 'lg:col-start-2 lg:row-start-2',
        placeholderKey: 'profile.emailPlaceholder',
    },
]

const FIELD_ERROR_KEYS: Record<keyof ProfileErrors, string> = {
    lastname: 'recipient.invalidName',
    firstname: 'recipient.invalidName',
    middlename: 'recipient.invalidName',
    email: 'profile.invalidEmail',
}

const UPDATE_ERROR_KEYS: Record<RequestError['kind'], string> = {
    rejected: 'profile.updateErrors.rejected',
    server: 'profile.updateErrors.server',
    network: 'profile.updateErrors.network',
}

const isValidatedField = (field: ProfileFieldName): field is keyof ProfileErrors =>
    field !== 'city' && field !== 'phone'

const profileRoute = getRouteApi('/profile')

export function ProfilePage() {
    const { user } = profileRoute.useRouteContext()
    const { formVersion } = profileRoute.useLoaderData()
    const { authStore } = useStore()
    const router = useRouter()
    const { t } = useTranslation()
    const fieldIdPrefix = useId()
    const { errors, validateAll, revalidateField, resetErrors } = useFieldErrors(getProfileErrors)
    const [shownFormVersion, setShownFormVersion] = useState(formVersion)

    if (shownFormVersion !== formVersion) {
        setShownFormVersion(formVersion)
        resetErrors()
    }

    const handleChange = (field: keyof ProfileFields) => (event: ChangeEvent<HTMLInputElement>) => {
        const { value } = event.target

        authStore.setProfileField(field, value)

        if (isValidatedField(field)) {
            revalidateField(field, { ...authStore.profileForm, [field]: value })
        }
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        validateAll(authStore.profileForm)

        if (!isProfileValid(authStore.profileForm)) {
            return
        }

        await authStore.updateProfile()

        if (!authStore.isAuthenticated) {
            await router.invalidate()
        }
    }

    return (
        <section className="flex w-full flex-col lg:mt-10">
            <h1 className="mb-8 text-2xl leading-8 font-bold lg:mb-6">{t('profile.title')}</h1>

            <Observer>
                {() => {
                    const { profileForm, isUpdatingProfile, profileUpdateError, isProfileUpdated } = authStore

                    return (
                        <form noValidate onSubmit={handleSubmit} className="flex flex-col">
                            <div className="grid gap-4 lg:grid-cols-[342px_342px] lg:gap-x-10">
                                {PROFILE_FIELDS.map(field => {
                                    const fieldId = `${fieldIdPrefix}-${field.name}`
                                    const errorId = `${fieldId}-error`
                                    const { name } = field
                                    const error = isValidatedField(name) ? errors[name] : null

                                    return (
                                        <div key={name} className={cn('flex flex-col gap-1', field.desktopPlacement)}>
                                            <label
                                                htmlFor={fieldId}
                                                className="text-foreground text-sm leading-5.5 font-medium"
                                            >
                                                {t(field.labelKey)}
                                            </label>

                                            {name === 'phone' ? (
                                                <Input
                                                    id={fieldId}
                                                    name={name}
                                                    type={field.type}
                                                    value={formatPhoneInput(user.phone)}
                                                    readOnly
                                                />
                                            ) : (
                                                <Input
                                                    id={fieldId}
                                                    name={name}
                                                    type={field.type}
                                                    value={profileForm[name]}
                                                    placeholder={field.placeholderKey && t(field.placeholderKey)}
                                                    onChange={handleChange(name)}
                                                    readOnly={isUpdatingProfile}
                                                    aria-invalid={error ? true : undefined}
                                                    aria-describedby={error ? errorId : undefined}
                                                />
                                            )}

                                            {error && isValidatedField(name) && (
                                                <p id={errorId} className="text-destructive text-sm">
                                                    {t(FIELD_ERROR_KEYS[name])}
                                                </p>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>

                            <Button
                                type="submit"
                                size="large"
                                className="mt-10 w-full lg:mt-6 lg:w-85.75"
                                disabled={isUpdatingProfile}
                                aria-busy={isUpdatingProfile}
                            >
                                {isUpdatingProfile ? t('profile.updating') : t('profile.update')}
                            </Button>

                            {profileUpdateError && (
                                <p role="alert" className="text-destructive mt-4 text-sm">
                                    {t(UPDATE_ERROR_KEYS[profileUpdateError.kind])}
                                </p>
                            )}

                            {isProfileUpdated && (
                                <p role="status" className="mt-4 text-sm">
                                    {t('profile.updated')}
                                </p>
                            )}
                        </form>
                    )
                }}
            </Observer>
        </section>
    )
}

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
