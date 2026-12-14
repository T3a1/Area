import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { api } from '../../api/client'
import { apiErrorKey, type ApiErrorKey } from '../../lib/apiErrors'
import type { CatalogueEntry } from '../../lib/catalogue'
import { useDateFormat } from '../../lib/hooks'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { Alert, Button, LiveRegion, Loading, LoadError, PageHeader } from '../../ui'
import { Icon } from '../../ui/Icon'
import { Mark } from '../../ui/Mark'
import { pastelClass } from '../builder/pastel'
import { ServiceBadge } from './ServiceBadge'
import { oauthReturnFromSearch, serviceStatus, setConnected, type OauthReturn, type ServiceRow } from './servicesState'
import { useServices } from './useServices'

// Read once: the query is removed from the address so a reload does not announce it again.
function takeOauthReturn(): OauthReturn | null {
  const result = oauthReturnFromSearch(window.location.search)
  if (result) window.history.replaceState(window.history.state, '', window.location.pathname)
  return result
}

// /services/$service (mockup 11): what the service can do, and its connection.
export function ServiceDetailPage({ name }: { name: string }) {
  const { t } = useTranslation()
  const { state, reload, setValue } = useServices()
  const service = state.kind === 'ready' ? state.value.find((candidate) => candidate.name === name) : undefined

  if (!service) {
    return (
      <section aria-labelledby="page-title" className="flex flex-col gap-6">
        <PageHeader title={t('pages.services.title')} />
        {state.kind === 'loading' && <Loading label={t('services.loading')} />}
        {state.kind === 'error' && <LoadError error={state.error} onRetry={reload} />}
        {state.kind === 'ready' && <LoadError error="notFound" message={t('services.notFound')} />}
      </section>
    )
  }
  return <Detail service={service} onDisconnected={() => setValue((rows) => setConnected(rows, name, null))} />
}

function Detail({ service, onDisconnected }: { service: ServiceRow; onDisconnected: () => void }) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  // Read on the first render, before anything changes the address.
  const [oauthReturn, setOauthReturn] = useState<OauthReturn | null>(() => takeOauthReturn())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const status = serviceStatus(service)
  const returned = oauthReturn?.service === service.name ? oauthReturn : null

  async function connect() {
    if (busy) return
    setBusy(true)
    setError('')
    setOauthReturn(null)
    let failure: ApiErrorKey
    try {
      const { data, response } = await api.POST('/subscriptions/{service}', {
        params: { path: { service: service.name } },
        // The server only sends back to the addresses it allows: the list, which forwards here.
        body: { returnTo: `${window.location.origin}/services` },
      })
      if (data) {
        // The provider sends the user back here; the button stays busy until the page is left.
        setAnnouncement(t('services.redirecting', { name: service.displayName }))
        window.location.assign(data.authorizeUrl)
        return
      }
      failure = apiErrorKey(response.status)
    } catch {
      failure = 'network'
    }
    setError(`${t('services.connectFailed', { name: service.displayName })} ${t(`services.errors.${failure}`)}`)
    setBusy(false)
  }

  const statusText = {
    ready: t('services.status.ready'),
    toConnect: t('services.status.toConnect', { name: service.displayName }),
    expired: t('services.status.expired', { name: service.displayName }),
    connected: service.connectedAt ? t('services.status.connected', { date: formatDate(service.connectedAt) }) : '',
  }[status]

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-8">
      <LiveRegion message={announcement || (returned?.status === 'connected' ? t('services.return.connected', { name: service.displayName }) : '')} />
      <div className={`flex flex-col gap-4 rounded-5xl px-7 py-6 ${pastelClass[servicePastel(service.name)]}`}>
        <Link
          to="/services"
          className="flex size-12 items-center justify-center rounded-full bg-glass-strong text-ink hover:bg-paper hover:text-ink"
        >
          <Icon name="back" />
          <span className="sr-only">{t('services.backToList')}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-7">
          <Mark letters={serviceMark(service.name, service.displayName)} size="xl" solid />
          <div className="flex flex-1 min-w-60 flex-col items-start gap-2">
            <div className="[&>header]:mb-0">
              <PageHeader title={service.displayName} />
            </div>
            <ServiceBadge status={status} />
            <p className="text-[15px]">{statusText}</p>
          </div>
          {(status === 'toConnect' || status === 'expired') && (
            <Button busy={busy} onClick={() => void connect()}>
              {t(status === 'expired' ? 'services.reconnect' : 'services.connect', { name: service.displayName })}
            </Button>
          )}
        </div>
      </div>

      {returned?.status === 'error' && <Alert>{t('services.return.error', { name: service.displayName })}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-8 md:grid-cols-2">
        <EntryList title={t('services.actions')} entries={service.actions} empty={t('services.noActions')} />
        <EntryList title={t('services.reactions')} entries={service.reactions} empty={t('services.noReactions')} />
      </div>

      {service.needsSubscription && service.connectedAt && (
        <Disconnect service={service} onDisconnected={() => {
          onDisconnected()
          setAnnouncement(t('services.disconnected', { name: service.displayName }))
          // The button is gone with the connection: focus goes back to the top of the page.
          requestAnimationFrame(() => document.getElementById('page-title')?.focus())
        }} />
      )}
    </section>
  )
}

function EntryList({ title, entries, empty }: { title: string; entries: CatalogueEntry[]; empty: string }) {
  const id = useId()
  return (
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h2 id={id} className="type-overline text-muted">
        {title}
      </h2>
      {entries.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.name} className="rounded-3xl bg-surface px-5.5 py-4.5">
              <p className="text-lg leading-[22px] font-extrabold">{entry.displayName}</p>
              <p className="mt-0.5 type-body-s text-secondary">{entry.description}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// "Disconnect Gmail", then a confirmation in place.
function Disconnect({ service, onDisconnected }: { service: ServiceRow; onDisconnected: () => void }) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  async function disconnect() {
    if (busy) return
    setBusy(true)
    setError('')
    let failure: ApiErrorKey | null = null
    try {
      const { response } = await api.DELETE('/subscriptions/{service}', { params: { path: { service: service.name } } })
      // 404: there was no subscription left, which is what the user asked for.
      if (!response.ok && response.status !== 404) failure = apiErrorKey(response.status)
    } catch {
      failure = 'network'
    }
    setBusy(false)
    if (failure) setError(`${t('services.disconnectFailed', { name: service.displayName })} ${t(`services.errors.${failure}`)}`)
    else {
      setConfirming(false)
      onDisconnected()
    }
  }

  if (!confirming) {
    return (
      <Button variant="ghost" className="self-start text-danger underline hover:text-danger" onClick={() => setConfirming(true)}>
        {t('services.disconnect', { name: service.displayName })}
      </Button>
    )
  }
  return (
    <Alert tone="danger" live={false} title={t('services.confirm.question', { name: service.displayName })} className="self-start">
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button ref={confirmRef} busy={busy} onClick={() => void disconnect()}>
          {t('services.confirm.yes')}
        </Button>
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </Alert>
  )
}
