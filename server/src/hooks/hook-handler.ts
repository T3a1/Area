import { Injectable, Logger } from '@nestjs/common';
import type { Hook } from '../database/entities/index.js';

/**
 * What the scheduler does with a claimed hook: poll its service from the
 * cursor, store new events and start their runs (M12b, #72). It runs outside
 * any transaction, while the scheduler holds the hook's lease. Throwing marks
 * the poll as failed (`hooks.last_error`); the hook is polled again next time.
 */
export interface HookHandler {
  poll(hook: Hook): Promise<void>;
}

export const HOOK_HANDLER = Symbol('HOOK_HANDLER');

/** Placeholder until the polling of M12b: only logs the claimed hook. */
@Injectable()
export class LoggingHookHandler implements HookHandler {
  private readonly logger = new Logger(LoggingHookHandler.name);

  poll(hook: Hook): Promise<void> {
    this.logger.debug(`Hook ${hook.id} (workflow ${hook.workflowId}) is due`);
    return Promise.resolve();
  }
}
