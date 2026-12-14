import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { load, type Loaded } from './apiErrors'
import { localizeCatalogue, toCatalogue, type CatalogueService, type Words } from './catalogue'
import { useLoaded } from './hooks'

// The `catalogue.*` words of the current language; re-rendered when the language changes.
export function useCatalogueWords(): Words {
  const { t, i18n } = useTranslation()
  const lookup = t as unknown as (key: string) => string
  return (key) => (i18n.exists(key) ? lookup(key) : undefined)
}

// The catalogue in the user's language.
export function useLocalized(catalogue: CatalogueService[]): CatalogueService[] {
  return localizeCatalogue(catalogue, useCatalogueWords())
}

// GET /about.json as the catalogue of services, actions and reactions. Pages that only need the
// names keep working without it: they fall back to the technical names.
export function useCatalogue() {
  const { state, reload } = useLoaded(async (): Promise<Loaded<CatalogueService[]>> => {
    const about = await load(() => api.GET('/about.json'))
    return about.kind === 'ready' ? { kind: 'ready', value: toCatalogue(about.value) } : about
  })
  const catalogue = useLocalized(state.kind === 'ready' ? state.value : [])
  return { state, reload, catalogue }
}
