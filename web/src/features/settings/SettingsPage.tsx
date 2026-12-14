import { useTranslation } from 'react-i18next'
import { api } from '../../api/client'
import { readSession } from '../../api/session'
import { logOut } from '../auth/logOut'
import { load } from '../../lib/apiErrors'
import { useDateFormat, useLoaded } from '../../lib/hooks'
import { accountInitials } from '../../lib/serviceMark'
import { LanguageSwitch } from '../../layouts/LanguageSwitch'
import { Button, Loading, LoadError, PageHeader } from '../../ui'

// Mockup 13: the account, the language and logging out. A user name, failure alerts, changing the
// password or deleting the account need server routes that do not exist yet.
export function SettingsPage() {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  const { state, reload } = useLoaded(() => load(() => api.GET('/me')))
  const session = readSession()

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-[720px] flex flex-col gap-4">
      <PageHeader title={t('pages.settings.title')} />

      {state.kind === 'loading' && <Loading label={t('settings.loading')} />}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={reload} />}
      {state.kind === 'ready' && (
        <section aria-labelledby="account-title" className="flex items-center gap-7 p-6 rounded-5xl bg-violet">
          <span aria-hidden="true" className="flex flex-none items-center justify-center size-18 rounded-full bg-ink text-paper text-2xl font-extrabold">
            {accountInitials(state.value.email)}
          </span>
          <div className="min-w-0">
            <h2 id="account-title" className="type-section-title break-words">
              {state.value.email}
            </h2>
            <p className="text-secondary">{t('settings.memberSince', { date: formatDate(state.value.createdAt) })}</p>
          </div>
        </section>
      )}

      <ul aria-label={t('settings.preferences')} className="px-2 rounded-5xl bg-surface">
        <li className="flex flex-wrap items-center justify-between gap-4 min-h-18 px-4 py-3">
          <span className="type-row-title">{t('app.language')}</span>
          <LanguageSwitch />
        </li>
        {session && (
          <li className="flex flex-col justify-center min-h-18 px-4 py-3 border-t-2 border-paper">
            <span className="type-row-title">{t('settings.session')}</span>
            <span className="type-body-s text-secondary">{t('settings.sessionUntil', { date: formatDate(session.expiresAt) })}</span>
          </li>
        )}
      </ul>

      <Button variant="secondary" className="w-full" onClick={() => void logOut()}>
        {t('app.logOut')}
      </Button>
      <p className="text-center type-body-s text-muted">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </section>
  )
}
