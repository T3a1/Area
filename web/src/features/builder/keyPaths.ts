import type { NodeSchema } from '../../lib/catalogue.ts'

// The data a step can read from the steps before it (ADR-0008): `{{ trigger.title }}`,
// `{{ post_message.id }}`, listed from each node's `output` schema (ADR-0011).

export type KeyPath = { path: string; type: NodeSchema['type']; description?: string }

// Every field of an output schema, nested objects included (`trigger.user.login`).
// Arrays are listed as a whole: an index (`trigger.labels.0`) is typed by hand.
export function outputKeyPaths(schema: NodeSchema, prefix: string): KeyPath[] {
  const paths: KeyPath[] = []
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    const path = `${prefix}.${name}`
    paths.push({ path, type: property.type, description: property.description })
    if (property.type === 'object') paths.push(...outputKeyPaths(property, path))
  }
  return paths
}

export function placeholder(path: string): string {
  return `{{ ${path} }}`
}

// Inserts a placeholder where the cursor is, replacing the selection, and says where the cursor goes next.
export function insertAt(value: string, start: number, end: number, path: string): { value: string; cursor: number } {
  const text = placeholder(path)
  return { value: value.slice(0, start) + text + value.slice(end), cursor: start + text.length }
}

export type KeyPathSource = { id: string; label: string; paths: KeyPath[] }

// The field a single placeholder reads, by its description: `{{ trigger.title }}` -> "Issue title".
export function placeholderLabel(paths: KeyPath[], value: string): string | undefined {
  const match = /^\{\{\s*([\w.-]+)\s*\}\}$/.exec(value.trim())
  return match ? paths.find((path) => path.path === match[1])?.description : undefined
}
