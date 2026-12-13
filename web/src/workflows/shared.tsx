import { useTranslation } from 'react-i18next'
import type { LoadErrorKey, RunStatus } from './workflowState'

// The status is always written out: the colour only repeats it.
export function StatusBadge({ status }: { status: RunStatus }) {
  const { t } = useTranslation()
  return <span className={`run-status run-status--${status}`}>{t(`runs.status.${status}`)}</span>
}

type LoadErrorProps = {
  error: LoadErrorKey
  onRetry?: () => void
}

export function LoadError({ error, onRetry }: LoadErrorProps) {
  const { t } = useTranslation()

  return (
    <div className="alert" role="alert">
      <p>{t(`workflows.errors.${error}`)}</p>
      {error === 'signedOut' && <a href="/login">{t('app.logIn')}</a>}
      {onRetry && (error === 'network' || error === 'server') && (
        <button type="button" className="button button--secondary" onClick={onRetry}>
          {t('workflows.retry')}
        </button>
      )}
    </div>
  )
}
