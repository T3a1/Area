import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { type CheckStatus, HealthDto } from './health.dto.js';

/** Leaves room under the 1 s answer budget of SYS-HEALTH. */
export const DATABASE_TIMEOUT_MS = 500;

/** Name the hook scheduler registers its interval under (`HookScheduler`). */
export const HOOK_SCHEDULER_INTERVAL = 'hook-scheduler';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DataSource,
    private readonly registry: SchedulerRegistry,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Report the state of each dependency.',
    description:
      'Answers within 1 s even when a dependency does not answer. Never contains error details.',
  })
  @ApiOkResponse({ type: HealthDto, description: 'Every check is `up`.' })
  @ApiServiceUnavailableResponse({
    type: HealthDto,
    description: 'At least one check is `down`.',
  })
  async check(): Promise<HealthDto> {
    const [database, hookScheduler] = await Promise.all([
      this.database(),
      this.hookScheduler(),
    ]);
    const checks = { database, hookScheduler };
    const up = Object.values(checks).every((status) => status === 'up');
    const body: HealthDto = { status: up ? 'ok' : 'error', checks };
    if (!up) throw new ServiceUnavailableException(body);
    return body;
  }

  private async database(): Promise<CheckStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('timeout')),
        DATABASE_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.db.query('SELECT 1'), timeout]);
      return 'up';
    } catch {
      // The reason stays on the server: it may hold a host or a user name.
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }

  private hookScheduler(): Promise<CheckStatus> {
    const running = this.registry.doesExist(
      'interval',
      HOOK_SCHEDULER_INTERVAL,
    );
    return Promise.resolve(running ? 'up' : 'down');
  }
}
