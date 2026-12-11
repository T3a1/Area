import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  EVENT_DEDUP_CONSTRAINT,
  Event,
  Workflow,
  type Hook,
} from '../database/entities/index.js';
import { WorkflowEngine } from '../engine/workflow-engine.service.js';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import type { PollResult } from '../nodes/node.types.js';
import type { WorkflowDefinition } from '../workflows/workflow-validator.js';
import { nodeCursor, storedCursor, type TriggerRef } from './hook-cursor.js';
import type { HookHandler } from './hook-handler.js';

// The UNIQUE constraint is the deduplication (ADR-0003): an event the hook
// already stored is skipped, whatever instance or poll returns it again.
const INSERT_EVENT = `
  INSERT INTO events (hook_id, external_event_id, payload)
  VALUES ($1, $2, $3::jsonb)
  ON CONFLICT ON CONSTRAINT ${EVENT_DEDUP_CONSTRAINT} DO NOTHING`;

const SAVE_CURSOR = `UPDATE hooks SET cursor = $2::jsonb WHERE id = $1`;

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : JSON.stringify(error);
}

/**
 * Polls one claimed hook (M12b): asks the trigger's Action for the events
 * since the stored cursor, stores the new ones with the new cursor, then
 * starts one run per pending event. Called by the scheduler while it holds
 * the hook's lease, so no other instance handles this hook meanwhile.
 */
@Injectable()
export class HookPoller implements HookHandler {
  private readonly logger = new Logger(HookPoller.name);

  constructor(
    private readonly db: DataSource,
    private readonly registry: NodeRegistry,
    private readonly engine: WorkflowEngine,
  ) {}

  async poll(hook: Hook): Promise<void> {
    const workflow = await this.db
      .getRepository(Workflow)
      .findOneBy({ id: hook.workflowId });
    // Deleted since the claim: its hook goes with it (ON DELETE CASCADE).
    if (!workflow) return;
    const { trigger } = workflow.definition as unknown as WorkflowDefinition;
    const action = this.registry.getAction(trigger.service, trigger.action);
    if (!action) {
      throw new Error(`Unknown action ${trigger.service}.${trigger.action}`);
    }

    // Outside any transaction: this calls the external service.
    const result = await action.poll(
      trigger.params,
      nodeCursor(hook.cursor, trigger),
      { userId: workflow.userId },
    );
    await this.store(hook.id, trigger, result);
    await this.runPending(hook.id, workflow.id);
  }

  /** New events and the new cursor are saved together, or not at all. */
  private async store(
    hookId: string,
    trigger: TriggerRef,
    result: PollResult,
  ): Promise<void> {
    await this.db.transaction(async (manager) => {
      for (const event of result.events) {
        await manager.query(INSERT_EVENT, [
          hookId,
          event.externalId,
          JSON.stringify(event.payload),
        ]);
      }
      await manager.query(SAVE_CURSOR, [
        hookId,
        JSON.stringify(storedCursor(trigger, result.cursor)),
      ]);
    });
  }

  /**
   * Runs the workflow once per pending event, oldest first. Also picks up
   * events stored by an earlier poll whose run never started (server
   * stopped in between).
   */
  private async runPending(hookId: string, workflowId: string): Promise<void> {
    const events = this.db.getRepository(Event);
    const pending = await events.find({
      where: { hookId, status: 'pending' },
      order: { receivedAt: 'ASC', id: 'ASC' },
    });
    for (const event of pending) {
      await events.update(event.id, {
        status: 'processing',
        attempts: () => 'attempts + 1',
      });
      try {
        // A failed step is recorded in the run itself: the event is done.
        await this.engine.run(workflowId, {
          eventId: event.id,
          payload: event.payload,
        });
        await events.update(event.id, { status: 'done', lastError: null });
      } catch (error) {
        const message = errorMessage(error);
        this.logger.warn(`Event ${event.id} could not run: ${message}`);
        await events.update(event.id, { status: 'failed', lastError: message });
      }
    }
  }
}
