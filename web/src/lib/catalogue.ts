import type { components } from '../api/schema.d.ts'

// The builder's view of GET /about.json: what each service can trigger and run, with the schemas
// of their params and output (ADR-0011).

// `title` is added by `localizeCatalogue`: the field's name in the user's language.
type NodeSchemaDto = components['schemas']['NodeSchemaDto']
export type NodeSchema = Omit<NodeSchemaDto, 'properties' | 'items'> & {
  title?: string
  properties?: Record<string, NodeSchema>
  items?: NodeSchema
}
type AboutDto = components['schemas']['AboutDto']
type AboutNode = components['schemas']['AboutNodeDto']

export type CatalogueEntry = {
  name: string
  displayName: string
  description: string
  params: NodeSchema
  output: NodeSchema
}

export type CatalogueService = {
  name: string
  displayName: string
  needsSubscription: boolean
  actions: CatalogueEntry[]
  reactions: CatalogueEntry[]
}

export type EntryKind = 'trigger' | 'reaction'

const emptyObject: NodeSchema = { type: 'object', properties: {} }

function toEntry(node: AboutNode): CatalogueEntry {
  return {
    name: node.name,
    displayName: node.display_name || node.name,
    description: node.description,
    // Older servers sent no schema: treat it as "no params, no output" rather than fail.
    params: node.params ?? emptyObject,
    output: node.output ?? emptyObject,
  }
}

export function toCatalogue(about: AboutDto): CatalogueService[] {
  return about.server.services.map((service) => ({
    name: service.name,
    displayName: service.display_name || service.name,
    needsSubscription: service.needs_subscription ?? false,
    actions: service.actions.map(toEntry),
    reactions: service.reactions.map(toEntry),
  }))
}

// Looks a key up in the locale files: undefined when the web client has no words for it.
export type Words = (key: string) => string | undefined

function localizeSchema(schema: NodeSchema, words: Words, prefix: string, field: 'label' | 'output'): NodeSchema {
  const properties = Object.fromEntries(
    Object.entries(schema.properties ?? {}).map(([name, property]) => {
      const title = field === 'label' ? words(`${prefix}.${name}.label`) : undefined
      const description = field === 'label' ? words(`${prefix}.${name}.hint`) : words(`${prefix}.${name}`)
      return [name, { ...property, title: title ?? property.title, description: description ?? property.description }]
    }),
  )
  return { ...schema, properties }
}

function localizeEntry(entry: CatalogueEntry, words: Words, prefix: string): CatalogueEntry {
  return {
    ...entry,
    displayName: words(`${prefix}.name`) ?? entry.displayName,
    description: words(`${prefix}.description`) ?? entry.description,
    params: localizeSchema(entry.params, words, `${prefix}.params`, 'label'),
    output: localizeSchema(entry.output, words, `${prefix}.output`, 'output'),
  }
}

// The server describes its nodes in English, for developers. The locale files (`catalogue.*`)
// rephrase the known ones as plain sentences in the user's language; unknown ones keep the server's words.
export function localizeCatalogue<T extends CatalogueService>(catalogue: T[], words: Words): T[] {
  return catalogue.map((service) => {
    const prefix = `catalogue.${service.name}`
    return {
      ...service,
      displayName: words(`${prefix}.name`) ?? service.displayName,
      actions: service.actions.map((entry) => localizeEntry(entry, words, `${prefix}.actions.${entry.name}`)),
      reactions: service.reactions.map((entry) => localizeEntry(entry, words, `${prefix}.reactions.${entry.name}`)),
    }
  })
}

export function findService(catalogue: CatalogueService[], service: string): CatalogueService | undefined {
  return catalogue.find((candidate) => candidate.name === service)
}

export function findEntry(
  catalogue: CatalogueService[],
  kind: EntryKind,
  service: string,
  name: string,
): CatalogueEntry | undefined {
  const found = findService(catalogue, service)
  return (kind === 'trigger' ? found?.actions : found?.reactions)?.find((entry) => entry.name === name)
}

export function serviceName(catalogue: CatalogueService[], service: string): string {
  return findService(catalogue, service)?.displayName ?? service
}

export function entryName(catalogue: CatalogueService[], kind: EntryKind, service: string, name: string): string {
  return findEntry(catalogue, kind, service, name)?.displayName ?? name
}
