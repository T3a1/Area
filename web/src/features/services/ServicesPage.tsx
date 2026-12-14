import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@tanstack/react-router'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { Loading, LoadError, PageHeader } from '../../ui'
import { Mark } from '../../ui/Mark'
import { pastelClass } from '../builder/pastel'
import { ServiceBadge } from './ServiceBadge'
import { oauthReturnFromSearch, serviceStatus } from './servicesState'
import { useServices } from './useServices'

// Mockup 10: one tile per service, with what it can do and whether it is connected.
export function ServicesPage() {
  const { t } = useTranslation()
  const { state, reload } = useServices()
  const navigate = useNavigate()

  // Back from a provider (`?service=…&status=…`): the result belongs to the service's own page.
  useEffect(() => {
    const result = oauthReturnFromSearch(window.location.search)
    if (result) void navigate({ href: `/services/${encodeURIComponent(result.service)}${window.location.search}`, replace: true })
  }, [navigate])

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <PageHeader title={t('pages.services.title')} />
      {state.kind === 'loading' && <Loading label={t('services.loading')} />}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={reload} />}
      {state.kind === 'ready' &&
        (state.value.length === 0 ? (
          <p className="text-muted">{t('services.empty')}</p>
        ) : (
          <ul className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(264px,1fr))]">
            {state.value.map((service) => (
              <li key={service.name}>
                <Link
                  to="/services/$service"
                  params={{ service: service.name }}
                  className={`flex h-full min-h-37 flex-col rounded-3xl p-4 text-ink no-underline hover:text-ink hover:outline-2 hover:outline-ink ${pastelClass[servicePastel(service.name)]}`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <Mark letters={serviceMark(service.name, service.displayName)} size="s" />
                    <ServiceBadge status={serviceStatus(service)} />
                  </span>
                  <span className="mt-auto pt-6 block text-base leading-[22px] font-extrabold">{service.displayName}</span>
                  <span className="block text-sm text-secondary">
                    {t('services.counts', { actions: service.actions.length, reactions: service.reactions.length })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </section>
  )
}
