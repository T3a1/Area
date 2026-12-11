import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { Hook } from '../database/entities/index.js';
import { HookClaimer } from './hook-claimer.js';
import { HOOK_HANDLER, type HookHandler } from './hook-handler.js';
import {
  HOOK_SCHEDULER_CONFIG,
  type HookSchedulerConfig,
} from './hook-scheduler.config.js';

const INTERVAL_NAME = 'hook-scheduler';

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === 'string' ? error : JSON.stringify(error);
}

/**
 * The hook scheduler loop (M12a, ADR-0007): every `HOOK_POLL_INTERVAL_MS`,
 * claims the due hooks of enabled workflows and polls each one outside any
 * transaction. Several server instances can run it together: `SKIP LOCKED`
 * and the lease give each one different hooks.
 */
@Injectable()
export class HookScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(HookScheduler.name);
  private ticking = false;

  constructor(
    private readonly claimer: HookClaimer,
    private readonly registry: SchedulerRegistry,
    @Inject(HOOK_HANDLER) private readonly handler: HookHandler,
    @Inject(HOOK_SCHEDULER_CONFIG) private readonly config: HookSchedulerConfig,
  ) {}

  onApplicationBootstrap(): void {
    // Registered here rather than with `@Interval` so the period comes from
    // the configuration.
    const timer = setInterval(
      () => void this.tick(),
      this.config.pollIntervalMs,
    );
    this.registry.addInterval(INTERVAL_NAME, timer);
  }

  onApplicationShutdown(): void {
    if (this.registry.doesExist('interval', INTERVAL_NAME)) {
      this.registry.deleteInterval(INTERVAL_NAME);
    }
  }

  /**
   * One pass: creates the missing hooks, claims a batch of due hooks and
   * polls them. Skipped when the previous pass is still running. Returns the
   * number of hooks polled.
   */
  async tick(): Promise<number> {
    if (this.ticking) return 0;
    this.ticking = true;
    try {
      await this.claimer.ensureHooks();
      const hooks = await this.claimer.claimDue(
        this.config.batchSize,
        this.config.leaseMs,
      );
      // In parallel, so the last hook of the batch is polled well within
      // its lease.
      await Promise.all(hooks.map((hook) => this.process(hook)));
      return hooks.length;
    } catch (error) {
      this.logger.error(`Hook scheduler tick failed: ${errorMessage(error)}`);
      return 0;
    } finally {
      this.ticking = false;
    }
  }

  private async process(hook: Hook): Promise<void> {
    let failure: string | null = null;
    try {
      await this.handler.poll(hook);
    } catch (error) {
      failure = errorMessage(error);
      this.logger.warn(`Polling hook ${hook.id} failed: ${failure}`);
    }
    try {
      await this.claimer.release(hook.id, this.config.pollIntervalMs, failure);
    } catch (error) {
      // The lease expires on its own and the hook becomes claimable again.
      this.logger.error(
        `Releasing hook ${hook.id} failed: ${errorMessage(error)}`,
      );
    }
  }
}
