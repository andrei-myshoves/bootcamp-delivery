import type { LinkComponentProps } from '@tanstack/react-router'
import type { VariantProps } from 'class-variance-authority'

import { Link } from '@tanstack/react-router'

import { buttonVariants } from '@/components/ui/button/Button'
import { cn } from '@/shared/lib/utils'

type AppLinkProps = LinkComponentProps<'a'> & VariantProps<typeof buttonVariants>

export function AppLink({ className, variant, size, ...props }: AppLinkProps) {
    return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
