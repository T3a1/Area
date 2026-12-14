// Temporary hand-written client for GET /about.json: replaced by the generated client
// (ADR-0009, src/api/client.ts) once the OpenAPI description is served (M14, #75).
import type { components } from './schema.d.ts'

// A node's parameter or output schema (ADR-0011).
export type NodeSchema = components['schemas']['NodeSchemaDto']

export type CatalogueEntry = {
  name: string
  description: string
  // The node's parameter schema: the builder generates the step's form from it.
  params: NodeSchema
}

// What a node with no parameters declares (ADR-0011).
export const noParams: NodeSchema = { type: 'object', properties: {} }

const schemaTypes: readonly string[] = ['string', 'number', 'integer', 'boolean', 'array', 'object']

export type CatalogueService = {
  name: string
  actions: CatalogueEntry[]
  reactions: CatalogueEntry[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

// Checks the shape the builder reads; the server already refuses any other keyword at start-up (ADR-0011).
function isNodeSchema(value: unknown): value is NodeSchema {
  if (!isRecord(value) || typeof value.type !== 'string' || !schemaTypes.includes(value.type)) return false
  if (value.description !== undefined && typeof value.description !== 'string') return false
  if (value.required !== undefined) {
    if (!Array.isArray(value.required) || !value.required.every((name) => typeof name === 'string')) return false
  }
  if (value.enum !== undefined) {
    if (!Array.isArray(value.enum) || !value.enum.every((item) => ['string', 'number'].includes(typeof item))) {
      return false
    }
  }
  if (value.items !== undefined && !isNodeSchema(value.items)) return false
  if (value.properties !== undefined) {
    if (!isRecord(value.properties) || !Object.values(value.properties).every(isNodeSchema)) return false
  }
  return true
}

function parseEntries(value: unknown): CatalogueEntry[] | null {
  if (!Array.isArray(value)) return null
  const entries: CatalogueEntry[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== 'string' || typeof item.description !== 'string') return null
    // A server older than #207 sends no schema: the step then has no parameter to fill.
    const params = item.params ?? noParams
    if (!isNodeSchema(params) || params.type !== 'object') return null
    entries.push({ name: item.name, description: item.description, params })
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
