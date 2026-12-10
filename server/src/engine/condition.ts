/**
 * The ADR-0008 condition, evaluated on the trigger output before any step:
 * `null`, one comparison `{ left, operator, right }`, or one group
 * `{ all: [...] }` / `{ any: [...] }` (not nested).
 */
import { isDeepStrictEqual } from 'node:util';
import type { OPERATORS } from '../workflows/workflow-validator.js';
import {
  MissingKeyPathError,
  resolveValue,
  type Outputs,
} from './key-path-resolver.js';

export type Operator = (typeof OPERATORS)[number];

export interface Comparison {
  left: unknown;
  operator: Operator;
  right?: unknown;
}

export type Condition =
  null | Comparison | { all: Comparison[] } | { any: Comparison[] };

/**
 * A comparison operand. A key path that reads nothing gives `undefined`
 * instead of failing the run: the comparison is then false (and `exists`
 * tells whether the value is there).
 */
function operand(value: unknown, outputs: Outputs): unknown {
  try {
    return resolveValue(value, outputs);
  } catch (error) {
    if (error instanceof MissingKeyPathError) return undefined;
    throw error;
  }
}

/** A number, or a string that is one (`"42"`); otherwise `undefined`. */
function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number')
    return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function isScalar(value: unknown): value is string | number | boolean {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function contains(left: unknown, right: unknown): boolean {
  if (right === undefined) return false;
  if (typeof left === 'string') {
    return isScalar(right) && left.includes(String(right));
  }
  if (Array.isArray(left)) {
    return left.some((item) => isDeepStrictEqual(item, right));
  }
  return false;
}

function compare(
  left: unknown,
  right: unknown,
  test: (l: number, r: number) => boolean,
): boolean {
  const l = toNumber(left);
  const r = toNumber(right);
  return l !== undefined && r !== undefined && test(l, r);
}

export function evaluateComparison(
  comparison: Comparison,
  outputs: Outputs,
): boolean {
  const left = operand(comparison.left, outputs);
  if (comparison.operator === 'exists') {
    return left !== undefined && left !== null;
  }
  const right = operand(comparison.right, outputs);
  if (left === undefined) return false;
  switch (comparison.operator) {
    case 'equals': {
      return isDeepStrictEqual(left, right);
    }
    case 'not_equals': {
      return right !== undefined && !isDeepStrictEqual(left, right);
    }
    case 'contains': {
      return contains(left, right);
    }
    case 'gt': {
      return compare(left, right, (l, r) => l > r);
    }
    case 'lt': {
      return compare(left, right, (l, r) => l < r);
    }
    default: {
      // Unknown operators are rejected at save time.
      return false;
    }
  }
}

/** True if the `then` branch runs: no condition, or the condition holds. */
export function evaluateCondition(
  condition: Condition | undefined,
  outputs: Outputs,
): boolean {
  if (condition === null || condition === undefined) return true;
  if ('all' in condition) {
    return condition.all.every((c) => evaluateComparison(c, outputs));
  }
  if ('any' in condition) {
    return condition.any.some((c) => evaluateComparison(c, outputs));
  }
  return evaluateComparison(condition, outputs);
}
