import { useTranslation } from 'react-i18next'
import { cx } from '../../ui'
import type { ServiceStatus } from './servicesState'

// Light for a working connection, ink for one that needs the user (mockup 10). Nothing when there
// is no account to connect.
export function ServiceBadge({ status }: { status: ServiceStatus }) {
  const { t } = useTranslation()
  if (status === 'ready') return null
  return (
    <span
      className={cx(
        'inline-flex h-7.5 items-center rounded-full px-3.5 text-[13px] font-extrabold',
        status === 'connected' ? 'bg-glass-strong text-ink' : 'bg-ink text-paper',
      )}
    >
      {t(`services.badge.${status}`)}
    </span>
  )
}
