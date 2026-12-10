// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { Injectable } from '@nestjs/common';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import {
  schemaAt,
  validateValue,
  type NodeSchema,
  type SchemaError,
} from '../nodes/node-schema.js';
import type { AreaNode } from '../nodes/node.types.js';
import { hasPlaceholder, parseTemplate } from './key-path.js';

/** The definition as the DTO outline guarantees it (ADR-0008, version 1). */
export interface WorkflowDefinition {
  version: number;
  trigger: {
    id: string;
    service: string;
    action: string;
    params: Record<string, unknown>;
  };
  condition?: unknown;
  then: StepDefinition[];
  else?: StepDefinition[];
}

export interface StepDefinition {
  id: string;
  service: string;
  reaction: string;
  params: Record<string, unknown>;
}

/** Guard for the engine, not a product limit (ADR-0008). */
export const MAX_STEPS = 50;

export const OPERATORS = [
  'equals',
  'not_equals',
  'contains',
  'exists',
  'gt',
  'lt',
] as const;

const ID = /^[a-z][a-z0-9_]*$/;

/** What a key path may read at one place: node id → its output schema. */
type Scope = ReadonlyMap<string, NodeSchema>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function join(path: string, key: string | number): string {
  return path === '' ? String(key) : `${path}.${key}`;
}

/**
 * Save-time validation of a workflow definition (ADR-0008, M10b): registry
 * lookups, params against the node schemas, the condition, step ids and key
 * paths. Error paths start at the definition root (`then.0.params.channel`).
 */
@Injectable()
export class WorkflowValidator {
  constructor(private readonly registry: NodeRegistry) {}

  validate(definition: WorkflowDefinition): SchemaError[] {
    const errors: SchemaError[] = [];
    if (definition.version !== 1) {
      errors.push({ path: 'version', message: 'unknown version' });
    }

    const trigger = this.registry.getAction(
      definition.trigger.service,
      definition.trigger.action,
    );
    if (trigger) {
      // Trigger params are read before any node runs: no key path in scope.
      errors.push(
        ...this.checkParams(
          trigger,
          definition.trigger.params,
          'trigger.params',
          new Map(),
        ),
      );
    } else {
      errors.push(
        this.unknownNode(
          'action',
          definition.trigger.service,
          definition.trigger.action,
          'trigger',
        ),
      );
    }

    const triggerScope: Scope = new Map([
      ['trigger', trigger?.output ?? UNKNOWN_OUTPUT],
    ]);
    errors.push(...this.checkCondition(definition.condition, triggerScope));

    errors.push(...this.checkIds(definition));
    errors.push(...this.checkList(definition.then, 'then', triggerScope));
    errors.push(...this.checkList(definition.else ?? [], 'else', triggerScope));
    return errors;
  }

  private unknownNode(
    kind: 'action' | 'reaction',
    service: string,
    name: string,
    path: string,
  ): SchemaError {
    if (!this.registry.services().includes(service)) {
      return {
        path: join(path, 'service'),
        message: `unknown service "${service}"`,
      };
    }
    const label = kind === 'action' ? 'Action' : 'REAction';
    return {
      path: join(path, kind),
      message: `unknown ${label} "${name}" for service "${service}"`,
    };
  }

  /** Step ids are unique in the whole workflow and never `trigger`. */
  private checkIds(definition: WorkflowDefinition): SchemaError[] {
    const errors: SchemaError[] = [];
    const seen = new Set<string>();
    const lists = [
      ['then', definition.then],
      ['else', definition.else ?? []],
    ] as const;
    for (const [name, steps] of lists) {
      steps.forEach((step, index) => {
        const path = `${name}.${index}.id`;
        if (step.id === 'trigger') {
          errors.push({ path, message: '"trigger" is reserved' });
        } else if (seen.has(step.id)) {
          errors.push({ path, message: `duplicate step id "${step.id}"` });
        }
        seen.add(step.id);
      });
    }
    return errors;
  }

  /** A step reads `trigger` and the steps before it in the same list. */
  private checkList(
    steps: StepDefinition[],
    name: 'then' | 'else',
    triggerScope: Scope,
  ): SchemaError[] {
    const errors: SchemaError[] = [];
    if (steps.length > MAX_STEPS) {
      errors.push({
        path: name,
        message: `at most ${MAX_STEPS} steps per list`,
      });
    }
    const scope = new Map(triggerScope);
    steps.forEach((step, index) => {
      const path = `${name}.${index}`;
      const node = this.registry.getReaction(step.service, step.reaction);
      if (node) {
        errors.push(
          ...this.checkParams(node, step.params, join(path, 'params'), scope),
        );
      } else {
        errors.push(
          this.unknownNode('reaction', step.service, step.reaction, path),
        );
      }
      // An unknown node still takes its id, so later steps that read it
      // report only the unknown node, not a second error per key path.
      if (ID.test(step.id) && step.id !== 'trigger' && !scope.has(step.id)) {
        scope.set(step.id, node?.output ?? UNKNOWN_OUTPUT);
      }
    });
    return errors;
  }

  /**
   * Checks params against the node's schema (ADR-0011). A string with key
   * paths is checked here; every other value goes to `validateValue`.
   */
  private checkParams(
    node: AreaNode,
    params: Record<string, unknown>,
    path: string,
    scope: Scope,
  ): SchemaError[] {
    return checkValue(node.params, params, path, scope);
  }

  private checkCondition(condition: unknown, scope: Scope): SchemaError[] {
    if (condition === null || condition === undefined) return [];
    const path = 'condition';
    if (!isPlainObject(condition)) {
      return [{ path, message: 'must be null, a comparison or a group' }];
    }
    const group = groupOf(condition);
    if (group === undefined) return checkComparison(condition, path, scope);

    const keys = Object.keys(condition);
    if (keys.length !== 1) {
      return [{ path, message: 'a group has exactly one key, "all" or "any"' }];
    }
    const items = condition[group];
    const groupPath = join(path, group);
    if (!Array.isArray(items) || items.length === 0) {
      return [
        { path: groupPath, message: 'must be a non-empty list of comparisons' },
      ];
    }
    const errors: SchemaError[] = [];
    items.forEach((item, index) => {
      const itemPath = join(groupPath, index);
      if (isPlainObject(item) && groupOf(item) !== undefined) {
        errors.push({
          path: itemPath,
          message: 'nested condition groups are not allowed',
        });
      } else if (isPlainObject(item)) {
        errors.push(...checkComparison(item, itemPath, scope));
      } else {
        errors.push({ path: itemPath, message: 'must be a comparison' });
      }
    });
    return errors;
  }
}

/** Stand-in output for an unknown node: any path below it is accepted. */
const UNKNOWN_OUTPUT: NodeSchema = { type: 'object', properties: {} };

function groupOf(
  condition: Record<string, unknown>,
): 'all' | 'any' | undefined {
  if ('all' in condition) return 'all';
  if ('any' in condition) return 'any';
  return undefined;
}

function checkComparison(
  comparison: Record<string, unknown>,
  path: string,
  scope: Scope,
): SchemaError[] {
  const errors: SchemaError[] = [];
  for (const key of Object.keys(comparison)) {
    if (!['left', 'operator', 'right'].includes(key)) {
      errors.push({ path: join(path, key), message: 'unknown field' });
    }
  }
  const { operator } = comparison;
  if (!OPERATORS.includes(operator as (typeof OPERATORS)[number])) {
    errors.push({
      path: join(path, 'operator'),
      message: `unknown operator, expected one of ${OPERATORS.join(', ')}`,
    });
  }
  if (comparison.left === undefined) {
    errors.push({ path: join(path, 'left'), message: 'is required' });
  }
  if (operator === 'exists' && comparison.right !== undefined) {
    errors.push({
      path: join(path, 'right'),
      message: 'must be absent for "exists"',
    });
  } else if (operator !== 'exists' && comparison.right === undefined) {
    errors.push({ path: join(path, 'right'), message: 'is required' });
  }
  for (const side of ['left', 'right'] as const) {
    const value = comparison[side];
    if (typeof value === 'string' && hasPlaceholder(value)) {
      errors.push(...resolveKeyPaths(value, join(path, side), scope).errors);
    }
  }
  return errors;
}

/**
 * Checks every key path of a string: well-formed, `<id>` in scope, `<path>`
 * declared in that node's output. For a string that is one whole
 * placeholder, also returns the schema it reads so the caller checks its type.
 */
function resolveKeyPaths(
  value: string,
  path: string,
  scope: Scope,
): { errors: SchemaError[]; whole: boolean; read?: NodeSchema } {
  const { keyPaths, whole, malformed } = parseTemplate(value);
  const errors: SchemaError[] = malformed.map((text) => ({
    path,
    message: `malformed key path "${text}", expected {{ <id>.<field> }}`,
  }));
  let read: NodeSchema | undefined;
  for (const keyPath of keyPaths) {
    const output = scope.get(keyPath.id);
    if (output === undefined) {
      errors.push({
        path,
        message: `key path "${keyPath.raw}": "${keyPath.id}" is not in scope here`,
      });
      continue;
    }
    if (output === UNKNOWN_OUTPUT) continue;
    read = schemaAt(output, keyPath.path);
    if (read === undefined) {
      errors.push({
        path,
        message: `key path "${keyPath.raw}": "${keyPath.id}" does not produce "${keyPath.path.join('.')}"`,
      });
    }
  }
  return { errors, whole, read: whole ? read : undefined };
}

/** `integer` is accepted where `number` is expected (ADR-0011). */
function typeFits(expected: NodeSchema['type'], read: NodeSchema['type']) {
  return expected === read || (expected === 'number' && read === 'integer');
}

/**
 * `validateValue` with key paths: walks objects and arrays itself so that a
 * string holding `{{ … }}` is checked against the schema expected there.
 */
function checkValue(
  schema: NodeSchema,
  value: unknown,
  path: string,
  scope: Scope,
): SchemaError[] {
  if (typeof value === 'string' && hasPlaceholder(value)) {
    const { errors, whole, read } = resolveKeyPaths(value, path, scope);
    if (errors.length > 0) return errors;
    if (whole) {
      // `read` is undefined when the step read is unknown: already reported.
      if (read !== undefined && !typeFits(schema.type, read.type)) {
        return [
          {
            path,
            message: `expected ${schema.type}, key path reads ${read.type}`,
          },
        ];
      }
      return [];
    }
    if (schema.type !== 'string') {
      return [
        {
          path,
          message: `expected ${schema.type}, text with key paths is a string`,
        },
      ];
    }
    return [];
  }

  if (schema.type === 'object' && isPlainObject(value)) {
    const properties = schema.properties ?? {};
    const errors: SchemaError[] = [];
    for (const name of schema.required ?? []) {
      if (value[name] === undefined) {
        errors.push({ path: join(path, name), message: 'is required' });
      }
    }
    for (const [name, child] of Object.entries(value)) {
      if (!Object.hasOwn(properties, name)) {
        errors.push({ path: join(path, name), message: 'unknown field' });
      } else if (child !== undefined) {
        errors.push(
          ...checkValue(properties[name], child, join(path, name), scope),
        );
      }
    }
    return errors;
  }

  if (schema.type === 'array' && Array.isArray(value) && schema.items) {
    const items = schema.items;
    return value.flatMap((item, index) =>
      checkValue(items, item, join(path, index), scope),
    );
  }

  return validateValue(schema, value, path);
}
