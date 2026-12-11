/**
 * Runtime side of the ADR-0008 key paths: replaces `{{ <id>.<path> }}` with
 * values from the outputs of the nodes run so far. The syntax is parsed by
 * `workflows/key-path.ts`, shared with the save-time validator.
 */
import { parseTemplate, type KeyPath } from '../workflows/key-path.js';

/** Outputs of the nodes run so far, by id (`trigger`, then step ids). */
export type Outputs = Readonly<Record<string, unknown>>;

/** A key path that reads nothing at runtime: fails its step (ADR-0008). */
export class MissingKeyPathError extends Error {
  constructor(readonly keyPath: string) {
    super(`Key path {{ ${keyPath} }} resolves to nothing`);
    this.name = 'MissingKeyPathError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The value a key path points to, or `undefined` if there is none. */
export function readKeyPath(keyPath: KeyPath, outputs: Outputs): unknown {
  let value: unknown = Object.hasOwn(outputs, keyPath.id)
    ? outputs[keyPath.id]
    : undefined;
  for (const segment of keyPath.path) {
    if (!isRecord(value) || !Object.hasOwn(value, segment)) return undefined;
    value = value[segment];
  }
  return value;
}

/** How a value reads inside a longer string. */
function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  // Objects and arrays as JSON; null as an empty string.
  return value === null ? '' : (JSON.stringify(value) ?? '');
}

/**
 * One string with its key paths replaced. A string that is exactly one
 * placeholder gives the value with its JSON type; otherwise each value is
 * converted to text. Throws `MissingKeyPathError` if a key path reads nothing.
 */
export function resolveString(template: string, outputs: Outputs): unknown {
  const { keyPaths, whole } = parseTemplate(template);
  if (keyPaths.length === 0) return template;

  const values = new Map<string, unknown>();
  for (const keyPath of keyPaths) {
    const value = readKeyPath(keyPath, outputs);
    if (value === undefined) throw new MissingKeyPathError(keyPath.raw);
    values.set(keyPath.raw, value);
  }
  if (whole) return values.get(keyPaths[0].raw);

  // Malformed placeholders are left as they are: save-time validation
  // rejects them, so they only reach here from a workflow written by hand.
  return template.replaceAll(/\{\{([^{}]*)\}\}/g, (match, inner: string) => {
    const raw = inner.trim();
    return values.has(raw) ? asText(values.get(raw)) : match;
  });
}

/** Any params value with every string inside it resolved. */
export function resolveValue(value: unknown, outputs: Outputs): unknown {
  if (typeof value === 'string') return resolveString(value, outputs);
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, outputs));
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolveValue(v, outputs)]),
    );
  }
  return value;
}

/** Reaction params with their key paths replaced, just before the step. */
export function resolveParams(
  params: Record<string, unknown>,
  outputs: Outputs,
): Record<string, unknown> {
  return resolveValue(params, outputs) as Record<string, unknown>;
}
