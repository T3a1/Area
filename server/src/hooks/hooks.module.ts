import { Module } from '@nestjs/common';
import { HookClaimer } from './hook-claimer.js';
import { HOOK_HANDLER, LoggingHookHandler } from './hook-handler.js';
import {
  HOOK_SCHEDULER_CONFIG,
  hookSchedulerConfig,
} from './hook-scheduler.config.js';
import { HookScheduler } from './hook-scheduler.service.js';

/**
 * The hook scheduler (M12). Needs `DatabaseModule` and
 * `ScheduleModule.forRoot()` in the root module.
 */
@Module({
  providers: [
    HookClaimer,
    HookScheduler,
    { provide: HOOK_HANDLER, useClass: LoggingHookHandler },
    { provide: HOOK_SCHEDULER_CONFIG, useFactory: () => hookSchedulerConfig() },
  ],
  exports: [HookScheduler],
})
export class HooksModule {}
