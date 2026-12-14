import type { components } from '../../api/schema.d.ts'
import type { CatalogueEntry, CatalogueService } from '../../lib/catalogue.ts'

type Subscription = components['schemas']['SubscriptionDto']
type Workflow = components['schemas']['WorkflowDto']

// The badge of a service (mockup 10): nothing to connect, connected, connection expired, or to connect.
export type ServiceStatus = 'ready' | 'connected' | 'expired' | 'toConnect'

export type ServiceRow = {
  name: string
  displayName: string
  needsSubscription: boolean
  // When the user subscribed, null when the service is not connected.
  connectedAt: string | null
  // A workflow failed because this connection must be renewed (LastRunDto.needsReconnect).
  expired: boolean
  actions: CatalogueEntry[]
  reactions: CatalogueEntry[]
}

// One row per service of about.json, in its order; subscriptions to a service it no longer lists are dropped.
export function mergeServices(catalogue: CatalogueService[], subscriptions: Subscription[], workflows: Workflow[] = []): ServiceRow[] {
  const connected = new Map(subscriptions.map((subscription) => [subscription.service, subscription.createdAt]))
  const expired = new Set(workflows.flatMap((workflow) => (workflow.lastRun?.needsReconnect ? [workflow.lastRun.needsReconnect] : [])))
  return catalogue.map((service) => ({
    name: service.name,
    displayName: service.displayName,
    needsSubscription: service.needsSubscription,
    connectedAt: connected.get(service.name) ?? null,
    expired: connected.has(service.name) && expired.has(service.name),
    actions: service.actions,
    reactions: service.reactions,
  }))
}

export function serviceStatus(row: ServiceRow): ServiceStatus {
  if (!row.needsSubscription) return 'ready'
  if (row.connectedAt === null) return 'toConnect'
  return row.expired ? 'expired' : 'connected'
}

export function setConnected(rows: ServiceRow[], name: string, connectedAt: string | null): ServiceRow[] {
  return rows.map((row) => (row.name === name ? { ...row, connectedAt, expired: connectedAt === null ? false : row.expired } : row))
}

export type OauthReturn = { service: string; status: 'connected' | 'error' }

// The server sends the user back to the `returnTo` page with `?service=<id>&status=connected|error`.
export function oauthReturnFromSearch(search: string): OauthReturn | null {
  const query = new URLSearchParams(search)
  const service = query.get('service')?.trim()
  const status = query.get('status')
  if (!service || (status !== 'connected' && status !== 'error')) return null
  return { service, status }
}
