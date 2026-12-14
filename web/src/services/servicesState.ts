import type { components } from '../api/schema.d.ts'

type AboutService = components['schemas']['AboutServiceDto']
type Subscription = components['schemas']['SubscriptionDto']

export type ServiceRow = {
  name: string
  displayName: string
  iconUrl: string
  // When the user subscribed, null when the service is not connected.
  connectedAt: string | null
}

// One row per service of about.json, in its order; subscriptions to a service it no longer lists are dropped.
export function mergeServices(services: AboutService[], subscriptions: Subscription[]): ServiceRow[] {
  const connected = new Map(subscriptions.map((subscription) => [subscription.service, subscription.createdAt]))
  return services.map((service) => ({
    name: service.name,
    displayName: service.display_name,
    iconUrl: service.icon_url,
    connectedAt: connected.get(service.name) ?? null,
  }))
}

export function setConnected(rows: ServiceRow[], name: string, connectedAt: string | null): ServiceRow[] {
  return rows.map((row) => (row.name === name ? { ...row, connectedAt } : row))
}

// Logos are server paths: they go through the same base address as the API calls.
export function iconSrc(baseUrl: string, iconUrl: string): string {
  return /^https?:\/\//.test(iconUrl) ? iconUrl : `${baseUrl}${iconUrl}`
}

export type OauthReturn = { service: string; status: 'connected' | 'error' }

// The server sends the user back to `/services?service=<id>&status=connected|error` after the provider.
export function oauthReturnFromSearch(search: string): OauthReturn | null {
  const query = new URLSearchParams(search)
  const service = query.get('service')?.trim()
  const status = query.get('status')
  if (!service || (status !== 'connected' && status !== 'error')) return null
  return { service, status }
}

// Keys under `services.errors` in the locale files: the screens never show the server's own text.
export type ServiceErrorKey = 'signedOut' | 'unknownService' | 'notConfigured' | 'refused' | 'network' | 'server'

// `status` is null when the request never got an answer (offline, server down, CORS).
export function serviceErrorKey(status: number | null): ServiceErrorKey {
  if (status === null) return 'network'
  if (status === 401) return 'signedOut'
  if (status === 404) return 'unknownService'
  if (status === 503) return 'notConfigured'
  if (status === 400) return 'refused'
  return 'server'
}
