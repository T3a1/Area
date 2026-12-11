/** The part of a workflow trigger that decides what the hook polls. */
export interface TriggerRef {
  service: string;
  action: string;
  params: Record<string, unknown>;
}

/**
 * What `hooks.cursor` holds: the node's own cursor (`state`) and the trigger
 * it belongs to. When the user changes the trigger, the old state means
 * nothing to the new one, so polling starts again from `null`.
 */
export interface StoredCursor {
  trigger: TriggerRef;
  state: Record<string, unknown> | null;
}

/** JSON with object keys sorted: `jsonb` does not keep key order. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function triggerRef(trigger: TriggerRef): TriggerRef {
  return {
    service: trigger.service,
    action: trigger.action,
    params: trigger.params ?? {},
  };
}

/**
 * The node cursor to poll from: the stored state if it was saved for this
 * same trigger, `null` (first poll) otherwise.
 */
export function nodeCursor(
  stored: Record<string, unknown> | null,
  trigger: TriggerRef,
): Record<string, unknown> | null {
  if (stored === null || typeof stored !== 'object') return null;
  const { trigger: storedTrigger, state } = stored as Partial<StoredCursor>;
  if (canonical(storedTrigger) !== canonical(triggerRef(trigger))) return null;
  return state ?? null;
}

/** The value to save in `hooks.cursor` after a poll. */
export function storedCursor(
  trigger: TriggerRef,
  state: Record<string, unknown> | null,
): StoredCursor {
  return { trigger: triggerRef(trigger), state };
}
