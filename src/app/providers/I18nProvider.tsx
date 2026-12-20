import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'

import { LOCALE, messages } from '@/app/i18n'

interface I18nProviderProps {
    children: ReactNode
}

export function I18nProvider({ children }: I18nProviderProps) {
    return (
        <IntlProvider locale={LOCALE} messages={messages}>
            {children}
        </IntlProvider>
    )
}
