// Temporary hand-written client for GET /about.json: replaced by the generated client
// (ADR-0009, src/api/client.ts) once the OpenAPI description is served (M14, #75).

export type CatalogueEntry = {
  name: string
  description: string
}

export type CatalogueService = {
  name: string
  actions: CatalogueEntry[]
  reactions: CatalogueEntry[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseEntries(value: unknown): CatalogueEntry[] | null {
  if (!Array.isArray(value)) return null
  const entries: CatalogueEntry[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== 'string' || typeof item.description !== 'string') return null
    entries.push({ name: item.name, description: item.description })
  }
  return entries
}

// Keeps only the fields the builder reads, and refuses a response that does not have them.
export function parseAbout(value: unknown): CatalogueService[] {
  const services = isRecord(value) && isRecord(value.server) ? value.server.services : undefined
  if (!Array.isArray(services)) throw new Error('about.json: server.services is missing')
  return services.map((service, index) => {
    const actions = isRecord(service) ? parseEntries(service.actions) : null
    const reactions = isRecord(service) ? parseEntries(service.reactions) : null
    if (!isRecord(service) || typeof service.name !== 'string' || !actions || !reactions) {
      throw new Error(`about.json: server.services.${index} is malformed`)
    }
    return { name: service.name, actions, reactions }
  })
}

// `apiUrl` is the server origin, '' when the web client is served behind the same origin.
export async function loadCatalogue(apiUrl: string, signal?: AbortSignal): Promise<CatalogueService[]> {
  const response = await fetch(`${apiUrl}/about.json`, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`about.json: HTTP ${response.status}`)
  return parseAbout(await response.json())
}
