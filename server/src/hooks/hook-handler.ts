import type { Hook } from '../database/entities/index.js';

/**
 * What the scheduler does with a claimed hook: poll its service from the
 * cursor, store new events and start their runs (`HookPoller`). It runs
 * outside any transaction, while the scheduler holds the hook's lease.
 * Throwing marks the poll as failed (`hooks.last_error`); the hook is polled
 * again next time.
 */
export interface HookHandler {
  poll(hook: Hook): Promise<void>;
}

export const HOOK_HANDLER = Symbol('HOOK_HANDLER');
