import { type ReactNode } from 'react'
import { useLocation } from '@tanstack/react-router'

import { Header } from '@/components/layout/header/Header'
import { Footer } from '@/components/layout/footer/Footer'
import { hasCheckoutFooter } from '@/components/layout/footer/checkoutFooter'
import { cn } from '@/shared/lib/utils'

/** Pages without the desktop header (Figma «Вход в личный кабинет» shows only the logo). */
const PATHS_WITHOUT_HEADER = new Set(['/sign-in'])

interface LayoutProps {
    children: ReactNode
}

export function Layout({ children }: LayoutProps) {
    const { pathname } = useLocation()

    return (
        <div
            className={cn(
                'flex min-h-screen flex-col px-4 pt-4 pb-24',
                // The fixed mobile «Итого» panel is taller than pb-24: the padding reserves its height plus a margin
                // (the footer's own pt-2 takes part of it), so the last control — e.g. «Продолжить» after validation
                // errors grew the form — can always be scrolled clear of the panel.
                hasCheckoutFooter(pathname) && 'pb-[calc(var(--checkout-footer-height)+(--spacing(4)))] lg:pb-24'
            )}
        >
            {!PATHS_WITHOUT_HEADER.has(pathname) && <Header className="mb-2" />}
            <main className="lg:flex-1">{children}</main>
            <Footer className="pt-2" />
        </div>
    )
}
