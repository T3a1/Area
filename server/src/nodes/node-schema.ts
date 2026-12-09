/**
 * Parameter and output schemas of a node (ADR-0011): a small subset of
 * JSON Schema written as plain objects, published unchanged in `about.json`.
 */

export type SchemaType =
  'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';

export interface NodeSchema {
  type: SchemaType;
  description?: string;
  /** `object` only: its fields. */
  properties?: Record<string, NodeSchema>;
  /** `object` only: names of the mandatory fields. */
  required?: string[];
  /** `array` only: the schema of every element. */
  items?: NodeSchema;
  /** `string`, `number`, `integer` only: allowed values. */
  enum?: (string | number)[];
  /** `string` only, informative (`uri`, `date-time`, `email`): not checked. */
  format?: string;
}

/** The root of a parameter or output schema is always an object. */
export interface ObjectSchema extends NodeSchema {
  type: 'object';
  properties: Record<string, NodeSchema>;
}

/** One validation error; `path` is a dot path (`then.0.params.channel`). */
export interface SchemaError {
  path: string;
  message: string;
}

const TYPES: readonly SchemaType[] = [
  'string',
  'number',
  'integer',
  'boolean',
  'array',
  'object',
];

const KEYWORDS: Record<SchemaType, readonly string[]> = {
  string: ['type', 'description', 'enum', 'format'],
  number: ['type', 'description', 'enum'],
  integer: ['type', 'description', 'enum'],
  boolean: ['type', 'description'],
  array: ['type', 'description', 'items'],
  object: ['type', 'description', 'properties', 'required'],
};

function join(path: string, key: string | number): string {
  return path === '' ? String(key) : `${path}.${key}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Checks that a schema only uses the keywords ADR-0011 allows.
 * Run by the registry at start-up, so a bad schema stops the server.
 */
export function checkSchema(schema: unknown, path = ''): SchemaError[] {
  if (!isPlainObject(schema)) {
    return [{ path, message: 'schema must be an object' }];
  }
  const type = schema.type as SchemaType;
  if (!TYPES.includes(type)) {
    return [{ path, message: `unknown or missing type ${String(type)}` }];
  }

  const errors: SchemaError[] = [];
  for (const key of Object.keys(schema)) {
    if (!KEYWORDS[type].includes(key)) {
      errors.push({
        path,
        message: `keyword "${key}" is not allowed for type ${type}`,
      });
    }
  }
  if (
    schema.description !== undefined &&
    typeof schema.description !== 'string'
  ) {
    errors.push({ path, message: 'description must be a string' });
  }

  if (type === 'object') {
    const properties = schema.properties;
    if (!isPlainObject(properties)) {
      errors.push({ path, message: 'object schema needs "properties"' });
    } else {
      for (const [name, child] of Object.entries(properties)) {
        errors.push(...checkSchema(child, join(path, name)));
      }
      const required = schema.required;
      if (required !== undefined) {
        if (
          !Array.isArray(required) ||
          required.some((r) => typeof r !== 'string' || !(r in properties))
        ) {
          errors.push({
            path,
            message: '"required" must list names declared in "properties"',
          });
        }
      }
    }
  }

  if (type === 'array') {
    if (schema.items === undefined) {
      errors.push({ path, message: 'array schema needs "items"' });
    } else {
      errors.push(...checkSchema(schema.items, join(path, 'items')));
    }
  }

  if (schema.enum !== undefined) {
    const expected = type === 'string' ? 'string' : 'number';
    if (
      !Array.isArray(schema.enum) ||
      schema.enum.length === 0 ||
      schema.enum.some((v) => typeof v !== expected)
    ) {
      errors.push({
        path,
        message: `"enum" must be a non-empty list of ${expected}s`,
      });
    }
  }

  if (schema.format !== undefined && typeof schema.format !== 'string') {
    errors.push({ path, message: 'format must be a string' });
  }

  return errors;
}

function matchesType(type: SchemaType, value: unknown): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return Number.isInteger(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'object':
      return isPlainObject(value);
  }
}

/**
 * Validates a value against a schema. Unknown object fields are rejected.
 * Key paths (`{{ … }}`) are not resolved here: M10b handles them before
 * calling this, following the rules of ADR-0011.
 */
export function validateValue(
  schema: NodeSchema,
  value: unknown,
  path = '',
): SchemaError[] {
  if (!matchesType(schema.type, value)) {
    return [{ path, message: `expected ${schema.type}` }];
  }

  if (schema.enum !== undefined && !schema.enum.includes(value as string)) {
    return [
      { path, message: `must be one of ${schema.enum.map(String).join(', ')}` },
    ];
  }

  const errors: SchemaError[] = [];
  if (schema.type === 'object') {
    const object = value as Record<string, unknown>;
    const properties = schema.properties ?? {};
    for (const name of schema.required ?? []) {
      if (object[name] === undefined) {
        errors.push({ path: join(path, name), message: 'is required' });
      }
    }
    for (const [name, child] of Object.entries(object)) {
      const childSchema = properties[name];
      if (childSchema === undefined) {
        errors.push({ path: join(path, name), message: 'unknown field' });
      } else if (child !== undefined) {
        errors.push(...validateValue(childSchema, child, join(path, name)));
      }
    }
  }

  if (schema.type === 'array' && schema.items !== undefined) {
    const items = schema.items;
    (value as unknown[]).forEach((item, index) => {
      errors.push(...validateValue(items, item, join(path, index)));
    });
  }

  return errors;
}

/**
 * Returns the schema found at a path inside an output schema, or `undefined`
 * if the path is not declared. A numeric segment reads an array element.
 * Used to check key paths such as `{{ trigger.labels.0 }}` (M10b).
 */
export function schemaAt(
  schema: NodeSchema,
  path: readonly string[],
): NodeSchema | undefined {
  let current: NodeSchema | undefined = schema;
  for (const segment of path) {
    if (current === undefined) return undefined;
    if (current.type === 'object') {
      current = Object.hasOwn(current.properties ?? {}, segment)
        ? current.properties![segment]
        : undefined;
    } else if (current.type === 'array' && /^\d+$/.test(segment)) {
      current = current.items;
    } else {
      return undefined;
    }
  }
  return current;
}
