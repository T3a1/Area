import { api } from '../../api/client'
import { load, type Loaded } from '../../lib/apiErrors'
import { localizeCatalogue, toCatalogue } from '../../lib/catalogue'
import { useLoaded } from '../../lib/hooks'
import { useCatalogueWords } from '../../lib/useCatalogue'
import { mergeServices, type ServiceRow } from './servicesState'

// The services with the user's connections. The workflows only tell which connection expired:
// without them every connected service shows as connected.
async function fetchServices(): Promise<Loaded<ServiceRow[]>> {
  const [about, subscriptions, workflows] = await Promise.all([
    load(() => api.GET('/about.json')),
    load(() => api.GET('/subscriptions')),
    load(() => api.GET('/workflows')),
  ])
  if (about.kind !== 'ready') return about
  if (subscriptions.kind !== 'ready') return subscriptions
  return {
    kind: 'ready',
    value: mergeServices(toCatalogue(about.value), subscriptions.value, workflows.kind === 'ready' ? workflows.value : []),
  }
}

// The rows in the user's language (`catalogue.*` words).
export function useServices() {
  const loaded = useLoaded(fetchServices)
  const words = useCatalogueWords()
  const state = loaded.state.kind === 'ready' ? { kind: 'ready' as const, value: localizeCatalogue(loaded.state.value, words) } : loaded.state
  return { ...loaded, state }
}
