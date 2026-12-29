import type { Decorator } from '@storybook/react'

import { I18nProvider } from '@/app/providers/I18nProvider'

export const I18nDecorator: Decorator = Story => (
    <I18nProvider>
        <Story />
    </I18nProvider>
)
