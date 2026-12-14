import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import type { ApiErrorKey } from '../lib/apiErrors'
import { Banner, bannerActionClass } from './Banner'

type LoadErrorProps = { error: ApiErrorKey; onRetry?: () => void; message?: string }

// What a page shows when its data did not load (mockup 15): the reason, and the way out.
export function LoadError({ error, onRetry, message }: LoadErrorProps) {
  const { t } = useTranslation()
  const text = message ?? (error === 'network' ? t('errors.unreachable', { host: window.location.host }) : t(`errors.${error}`))
  const action =
    error === 'signedOut' ? (
      <Link to="/login" className={bannerActionClass}>
        {t('app.logIn')}
      </Link>
    ) : onRetry && error !== 'notFound' ? (
      <button type="button" className={bannerActionClass} onClick={onRetry}>
        {t('common.retry')}
      </button>
    ) : undefined
  return <Banner action={action}>{text}</Banner>
}
