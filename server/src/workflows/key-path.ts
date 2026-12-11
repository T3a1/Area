/**
 * Key paths of ADR-0008: `{{ <id>.<path> }}` inside a string, where `<id>` is
 * `trigger` or a step id and `<path>` is dot-separated (`trigger.labels.0`).
 * Shared by the save-time validator (M10b) and the engine (M11), so both read
 * the same syntax.
 */

/** One `{{ … }}` found in a string. */
export interface KeyPath {
  /** Text between the braces, trimmed: `trigger.title`. */
  raw: string;
  /** `trigger` or a step id. */
  id: string;
  /** Path inside that node's output: `['labels', '0']`. */
  path: string[];
}

export interface ParsedTemplate {
  keyPaths: KeyPath[];
  /** The string is exactly one placeholder: the value keeps its JSON type. */
  whole: boolean;
  /** Text of the placeholders that are not `<id>.<path>`. */
  malformed: string[];
}

const PLACEHOLDER = /\{\{([^{}]*)\}\}/g;
const ID = /^[a-z][a-z0-9_]*$/;
const SEGMENT = /^[A-Za-z0-9_-]+$/;

/** True if the string holds `{{` or `}}`, i.e. is meant as a template. */
export function hasPlaceholder(value: string): boolean {
  return value.includes('{{') || value.includes('}}');
}

/** Finds every placeholder of a string, valid or not. */
export function parseTemplate(value: string): ParsedTemplate {
  const keyPaths: KeyPath[] = [];
  const malformed: string[] = [];
  let count = 0;
  for (const match of value.matchAll(PLACEHOLDER)) {
    count += 1;
    const raw = match[1].trim();
    const [id, ...path] = raw.split('.');
    if (ID.test(id) && path.length > 0 && path.every((s) => SEGMENT.test(s))) {
      keyPaths.push({ raw, id, path });
    } else {
      malformed.push(raw);
    }
  }
  // Braces left after removing the placeholders are unbalanced: `{{ a.b`.
  if (hasPlaceholder(value.replaceAll(PLACEHOLDER, ''))) {
    malformed.push(value);
  }
  const whole = count === 1 && /^\{\{[^{}]*\}\}$/.test(value);
  return { keyPaths, whole, malformed };
}
