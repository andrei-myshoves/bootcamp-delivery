import LogoDelivery from '@/shared/assets/LogoDelivery.svg'
import { Link } from '@tanstack/react-router'
import { useIntl } from 'react-intl'

export function Logo() {
    const { formatMessage } = useIntl()

    return (
        <Link to="/">
            <img src={LogoDelivery} alt={formatMessage({ id: 'common.brand' })} className="h-6 w-auto" />
        </Link>
    )
}
