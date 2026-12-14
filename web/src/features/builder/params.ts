import type { NodeSchema } from '../../lib/catalogue.ts'
import type { ParamValues } from './draft.ts'

// The params form of a step, generated from its `params` schema (ADR-0011), and the conversion
// between what the fields hold (text) and the JSON values the workflow stores.

export type ParamField = {
  name: string
  type: NodeSchema['type']
  title?: string
  description?: string
  required: boolean
  enum?: (string | number)[]
  format?: string
}

// Keys under `builder.params.errors` in the locale files.
export type ParamError = 'required' | 'number' | 'integer' | 'boolean' | 'json' | 'enum'

export function paramFields(schema: NodeSchema): ParamField[] {
  const required = new Set(schema.required ?? [])
  return Object.entries(schema.properties ?? {}).map(([name, property]) => ({
    name,
    type: property.type,
    title: property.title,
    description: property.description,
    required: required.has(name),
    enum: property.enum,
    format: property.format,
  }))
}

// A value that is exactly one placeholder keeps the type of what it reads (ADR-0011): no conversion.
const singlePlaceholder = /^\{\{\s*[a-z][a-z0-9_]*(\.[\w-]+)+\s*\}\}$/

export function isSinglePlaceholder(value: string): boolean {
  return singlePlaceholder.test(value.trim())
}

// Empty fields first, then fields whose text cannot become the expected type.
export function paramErrors(schema: NodeSchema, values: ParamValues): Record<string, ParamError> {
  const errors: Record<string, ParamError> = {}
  for (const field of paramFields(schema)) {
    const raw = values[field.name] ?? ''
    const value = raw.trim()
    if (value === '') {
      if (field.required) errors[field.name] = 'required'
      continue
    }
    if (isSinglePlaceholder(value)) continue
    if (field.type === 'integer' && !/^-?\d+$/.test(value)) errors[field.name] = 'integer'
    else if (field.type === 'number' && !Number.isFinite(Number(value))) errors[field.name] = 'number'
    else if (field.type === 'boolean' && value !== 'true' && value !== 'false') errors[field.name] = 'boolean'
    else if ((field.type === 'array' || field.type === 'object') && !parsesAs(value, field.type)) errors[field.name] = 'json'
    else if (field.enum && !field.enum.map(String).includes(value)) errors[field.name] = 'enum'
  }
  return errors
}

function parsesAs(value: string, type: 'array' | 'object'): boolean {
  try {
    const parsed: unknown = JSON.parse(value)
    return type === 'array' ? Array.isArray(parsed) : typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
  } catch {
    return false
  }
}

// The params object of the workflow. Empty optional fields are left out. Call it on valid values only.
export function toParams(schema: NodeSchema, values: ParamValues): Record<string, unknown> {
  const params: Record<string, unknown> = {}
  for (const field of paramFields(schema)) {
    const raw = values[field.name] ?? ''
    if (raw.trim() === '') continue
    if (isSinglePlaceholder(raw) || field.type === 'string') params[field.name] = field.type === 'string' ? raw : raw.trim()
    else if (field.type === 'number' || field.type === 'integer') params[field.name] = Number(raw.trim())
    else if (field.type === 'boolean') params[field.name] = raw.trim() === 'true'
    else params[field.name] = JSON.parse(raw)
  }
  return params
}

// Back from a saved workflow to the text of each field.
export function fromParams(params: Record<string, unknown>): ParamValues {
  const values: ParamValues = {}
  for (const [name, value] of Object.entries(params)) {
    values[name] = typeof value === 'string' ? value : JSON.stringify(value)
  }
  return values
}

// `channel_id` -> "Channel id": the schemas have no titles, only property names.
export function humanize(name: string): string {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}
