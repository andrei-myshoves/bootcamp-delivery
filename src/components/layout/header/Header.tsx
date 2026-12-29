import { History, User } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useIntl } from 'react-intl'
import { useNavigate } from '@tanstack/react-router'

import { AppLink } from '@/components/AppLink/AppLink'
import { Button } from '@/components/ui/button/Button'
import { useStore } from '@/hooks/useStore'
import { Logo } from './Logo'
import LogOutIcon from '@/shared/assets/LogOutIcon.svg'

import { cn } from '@/shared/lib/utils'
interface HeaderProps {
    className?: string
}

export const Header = observer(function Header({ className }: HeaderProps) {
    const { formatMessage } = useIntl()
    const { authStore } = useStore()
    const navigate = useNavigate()

    const handleSignOut = async () => {
        await navigate({ to: '/' })
        authStore.signOut()
    }

    return (
        <header
            className={cn(
                'border-border-hard bg-background hidden items-center justify-between rounded-full border p-3 lg:flex',
                className
            )}
        >
            <Logo />

            <div className="flex items-center">
                <Button variant="wrapper" size="icon" aria-label={formatMessage({ id: 'navigation.history' })}>
                    <History size={18} />
                </Button>

                <AppLink
                    to="/profile"
                    variant="wrapper"
                    size="icon"
                    className="ml-4"
                    aria-label={formatMessage({ id: 'navigation.profile' })}
                >
                    <User size={18} />
                </AppLink>

                {authStore.isAuthenticated && (
                    <Button className="ml-6 h-10 px-6" onClick={handleSignOut}>
                        <span>{formatMessage({ id: 'navigation.signOut' })}</span>

                        <img src={LogOutIcon} alt="" aria-hidden className="size-4" />
                    </Button>
                )}
            </div>
        </header>
    )
})
