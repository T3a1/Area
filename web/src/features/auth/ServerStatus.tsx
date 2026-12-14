import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, baseUrl } from '../../api/client'
import { serverHost } from '../../api/serverAddress'
import { load } from '../../lib/apiErrors'
import { useLoaded } from '../../lib/hooks'
import { cx } from '../../ui'
import { ServerAddressDialog } from './ServerAddressDialog'

// "Server: area.example.com" above the login form (mockup 1), with a dot that says if it answers,
// and a button to point the client at another server.
export function ServerStatus() {
  const { t } = useTranslation()
  const { state } = useLoaded(() => load(() => api.GET('/health')))
  const [changing, setChanging] = useState(false)
  const host = serverHost(baseUrl, window.location.origin)
  const key = state.kind === 'error' ? 'auth.server.down' : 'auth.server.up'
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="flex items-center gap-2 type-overline text-secondary">
        <span aria-hidden="true" className={cx('size-2.5 rounded-full', state.kind === 'error' ? 'bg-danger' : 'bg-success')} />
        {t(key, { host })}
      </p>
      <button
        type="button"
        onClick={() => setChanging(true)}
        className="type-caption font-semibold text-ink underline underline-offset-4 cursor-pointer hover:text-secondary"
      >
        {t('auth.server.change')}
      </button>
      {changing && <ServerAddressDialog onClose={() => setChanging(false)} />}
    </div>
  )
}
