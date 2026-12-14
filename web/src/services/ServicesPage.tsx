import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, baseUrl } from '../api/client'
import { servicePastel } from '../components/servicePastel'
import { useDateFormat, useDocumentTitle } from '../workflows/hooks'
import {
  iconSrc,
  mergeServices,
  oauthReturnFromSearch,
  serviceErrorKey,
  setConnected,
  type OauthReturn,
  type ServiceErrorKey,
  type ServiceRow,
} from './servicesState'
import './services.css'

type ListState = { kind: 'loading' } | { kind: 'error'; error: ServiceErrorKey } | { kind: 'ready'; services: ServiceRow[] }

async function fetchServices(): Promise<ListState> {
  try {
    const [about, subscriptions] = await Promise.all([api.GET('/about.json'), api.GET('/subscriptions')])
    if (!about.data) return { kind: 'error', error: serviceErrorKey(about.response.status) }
    if (!subscriptions.data) return { kind: 'error', error: serviceErrorKey(subscriptions.response.status) }
    return { kind: 'ready', services: mergeServices(about.data.server.services, subscriptions.data) }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}

// Read once: the query is removed from the address so a reload does not announce it again.
function takeOauthReturn(): OauthReturn | null {
  const result = oauthReturnFromSearch(window.location.search)
  if (result) window.history.replaceState(null, '', window.location.pathname)
  return result
}

export function ServicesPage() {
  const { t } = useTranslation()
  const title = t('pages.services.title')
  useDocumentTitle(title)

  const [state, setState] = useState<ListState>({ kind: 'loading' })
  // undefined until the address has been read; null once there is nothing (left) to announce.
  const oauthReturn = useRef<OauthReturn | null | undefined>(undefined)
  // Names with a connect/disconnect request on the way: a second click waits for the first answer.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [confirming, setConfirming] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [actionError, setActionError] = useState('')

  // The provider's answer is announced once the list says which service it was about.
  const show = useCallback(
    (next: ListState) => {
      setState(next)
      const result = oauthReturn.current
      if (!result || next.kind !== 'ready') return
      oauthReturn.current = null
      const name = next.services.find((service) => service.name === result.service)?.displayName ?? result.service
      if (result.status === 'connected') setAnnouncement(t('services.return.connected', { name }))
      else setActionError(t('services.return.error', { name }))
    },
    [t],
  )

  useEffect(() => {
    if (oauthReturn.current === undefined) oauthReturn.current = takeOauthReturn()
    void fetchServices().then(show)
  }, [show])

  function retry() {
    setState({ kind: 'loading' })
    void fetchServices().then(show)
  }

  const markPending = (name: string, busy: boolean) =>
    setPending((names) => {
      const next = new Set(names)
      if (busy) next.add(name)
      else next.delete(name)
      return next
    })

  async function connect(service: ServiceRow) {
    if (pending.has(service.name)) return
    markPending(service.name, true)
    setActionError('')
    setAnnouncement('')

    let error: ServiceErrorKey
    try {
      const { data, response } = await api.POST('/subscriptions/{service}', {
        params: { path: { service: service.name } },
        body: { returnTo: `${window.location.origin}/services` },
      })
      if (data) {
        // The provider sends the user back here; the button stays busy until the page is left.
        setAnnouncement(t('services.redirecting', { name: service.displayName }))
        window.location.assign(data.authorizeUrl)
        return
      }
      error = serviceErrorKey(response.status)
    } catch {
      error = 'network'
    }
    setActionError(`${t('services.connectFailed', { name: service.displayName })} ${t(`services.errors.${error}`)}`)
    markPending(service.name, false)
  }

  async function disconnect(service: ServiceRow) {
    if (pending.has(service.name)) return
    markPending(service.name, true)
    setActionError('')
    setAnnouncement('')

    let error: ServiceErrorKey | null = null
    try {
      const { response } = await api.DELETE('/subscriptions/{service}', { params: { path: { service: service.name } } })
      // 404: there was no subscription left, which is what the user asked for.
      if (!response.ok && response.status !== 404) error = serviceErrorKey(response.status)
    } catch {
      error = 'network'
    }

    if (error) {
      setActionError(`${t('services.disconnectFailed', { name: service.displayName })} ${t(`services.errors.${error}`)}`)
    } else {
      setState((current) =>
        current.kind === 'ready' ? { kind: 'ready', services: setConnected(current.services, service.name, null) } : current,
      )
      setAnnouncement(t('services.disconnected', { name: service.displayName }))
    }
    setConfirming(null)
    markPending(service.name, false)
  }

  return (
    <section className="services" aria-labelledby="page-title">
      <header className="services__header">
        <h1 id="page-title">{title}</h1>
        <p className="services__description">{t('pages.services.description')}</p>
      </header>

      {/* Kept in the page so readers announce the text put in them. */}
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
      <p className="action-error" role="alert">
        {actionError}
      </p>

      {state.kind === 'loading' && <p role="status">{t('services.loading')}</p>}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={retry} />}
      {state.kind === 'ready' &&
        (state.services.length === 0 ? (
          <p className="services__empty">{t('services.empty')}</p>
        ) : (
          <ul className="service-list">
            {state.services.map((service) => (
              <ServiceItem
                key={service.name}
                service={service}
                busy={pending.has(service.name)}
                confirming={confirming === service.name}
                onConnect={() => void connect(service)}
                onAskDisconnect={() => setConfirming(service.name)}
                onCancel={() => setConfirming(null)}
                onDisconnect={() => void disconnect(service)}
              />
            ))}
          </ul>
        ))}
    </section>
  )
}

function LoadError({ error, onRetry }: { error: ServiceErrorKey; onRetry: () => void }) {
  const { t } = useTranslation()

  return (
    <div className="alert" role="alert">
      <p>{t(`services.errors.${error}`)}</p>
      {error === 'signedOut' && <a href="/login">{t('app.logIn')}</a>}
      {error !== 'signedOut' && (
        <button type="button" className="button button--secondary" onClick={onRetry}>
          {t('services.retry')}
        </button>
      )}
    </div>
  )
}

type ServiceItemProps = {
  service: ServiceRow
  busy: boolean
  confirming: boolean
  onConnect: () => void
  onAskDisconnect: () => void
  onCancel: () => void
  onDisconnect: () => void
}

function ServiceItem({ service, busy, confirming, onConnect, onAskDisconnect, onCancel, onDisconnect }: ServiceItemProps) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  const nameId = `service-${service.name}`
  const actionRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)

  // Focus follows the question: onto it when it opens, back to the card's button when it closes.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
    else if (wasConfirming.current) actionRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  const connected = service.connectedAt !== null

  return (
    // Blocs card: the service pastel when connected, surface when not.
    <li
      className={`service-item service-item--${connected ? servicePastel(service.name) : 'off'}`}
      aria-labelledby={nameId}
    >
      <div className="service-item__main">
        <img className="service-item__icon" src={iconSrc(baseUrl, service.iconUrl)} alt="" width={40} height={40} />
        <div>
          <h2 id={nameId} className="service-item__name">
            {service.displayName}
          </h2>
          <p className="service-item__status">
            {service.connectedAt ? (
              <>
                {t('services.connectedSince')}{' '}
                <time dateTime={service.connectedAt}>{formatDate(service.connectedAt)}</time>
              </>
            ) : (
              t('services.notConnected')
            )}
          </p>
        </div>
      </div>

      {confirming ? (
        <div className="service-item__confirm" role="group" aria-labelledby={`${nameId}-confirm`}>
          <p id={`${nameId}-confirm`}>{t('services.confirm.question', { name: service.displayName })}</p>
          <div className="service-item__actions">
            {/* aria-disabled rather than disabled: focus stays on the button while the server answers. */}
            <button
              ref={confirmRef}
              type="button"
              className="button button--primary"
              aria-disabled={busy || undefined}
              onClick={busy ? undefined : onDisconnect}
            >
              {t('services.confirm.yes')}
            </button>
            <button type="button" className="button button--secondary" onClick={onCancel}>
              {t('services.confirm.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="service-item__actions">
          <button
            ref={actionRef}
            type="button"
            className={`button ${connected ? 'button--secondary' : 'button--primary'}`}
            aria-disabled={busy || undefined}
            onClick={busy ? undefined : connected ? onAskDisconnect : onConnect}
          >
            {t(connected ? 'services.disconnect' : 'services.connect')}
            <span className="visually-hidden"> {service.displayName}</span>
          </button>
        </div>
      )}
    </li>
  )
}
