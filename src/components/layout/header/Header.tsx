import { History, User } from 'lucide-react'
import { type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { AppLink } from '@/components/AppLink/AppLink'
import { Button } from '@/components/ui/button/Button'
import { Logo } from './Logo'
import LogOutIcon from '@/shared/assets/LogOutIcon.svg'

import { cn } from '@/shared/lib/utils'
interface HeaderProps {
    className?: string
    children?: ReactNode
}

export function Header({ className }: HeaderProps) {
    const { t } = useTranslation()

    return (
        <header
            className={cn(
                'border-border-hard bg-background hidden items-center justify-between rounded-full border p-3 lg:flex',
                className
            )}
        >
            <Logo />

            <div className="flex items-center">
                <Button variant="wrapper" size="icon" aria-label={t('header.historyAriaLabel')}>
                    <History size={18} />
                </Button>

                <AppLink
                    to="/profile"
                    variant="wrapper"
                    size="icon"
                    className="ml-4"
                    aria-label={t('header.profileAriaLabel')}
                >
                    <User size={18} />
                </AppLink>

                <Button className="ml-6">
                    <span>{t('header.exit')}</span>

                    <img src={LogOutIcon} alt="" aria-hidden className="size-4" />
                </Button>
            </div>
        </header>
    )
}
