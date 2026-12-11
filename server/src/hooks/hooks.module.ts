import { Module } from '@nestjs/common';
import { EngineModule } from '../engine/engine.module.js';
import { HookClaimer } from './hook-claimer.js';
import { HOOK_HANDLER } from './hook-handler.js';
import { HookPoller } from './hook-poller.js';
import {
  HOOK_SCHEDULER_CONFIG,
  hookSchedulerConfig,
} from './hook-scheduler.config.js';
import { HookScheduler } from './hook-scheduler.service.js';

/**
 * The hook scheduler and poller (M12). Needs `DatabaseModule`,
 * `NodesModule.forRoot()` (global) and `ScheduleModule.forRoot()` in the
 * root module.
 */
@Module({
  imports: [EngineModule],
  providers: [
    HookClaimer,
    HookScheduler,
    { provide: HOOK_HANDLER, useClass: HookPoller },
    { provide: HOOK_SCHEDULER_CONFIG, useFactory: () => hookSchedulerConfig() },
  ],
  exports: [HookScheduler],
})
export class HooksModule {}
