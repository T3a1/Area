import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { type CheckStatus, HealthDto } from './health.dto.js';
import { OidcProviders } from './oidc-providers.js';

/** Leaves room under the 1 s answer budget of SYS-HEALTH. */
export const DATABASE_TIMEOUT_MS = 500;

/** Name the hook scheduler registers its interval under (`HookScheduler`). */
export const HOOK_SCHEDULER_INTERVAL = 'hook-scheduler';

/** Same budget as the database: the checks run in parallel. */
export const OIDC_TIMEOUT_MS = 500;

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DataSource,
    private readonly registry: SchedulerRegistry,
    private readonly oidcProviders: OidcProviders,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Report the state of each dependency.',
    description:
      'Answers within 1 s even when a dependency does not answer. Never contains error details. ' +
      '`oidc` is informative: when it is `down` only external sign-in fails, so it never makes the answer `503`.',
  })
  @ApiOkResponse({
    type: HealthDto,
    description: '`database` and `hookScheduler` are `up`.',
  })
  @ApiServiceUnavailableResponse({
    type: HealthDto,
    description: '`database` or `hookScheduler` is `down`.',
  })
  async check(): Promise<HealthDto> {
    const [database, hookScheduler, oidc] = await Promise.all([
      this.database(),
      this.hookScheduler(),
      this.oidc(),
    ]);
    // Only the dependencies the server cannot work without decide the 503.
    const up = database === 'up' && hookScheduler === 'up';
    const body: HealthDto = {
      status: up ? 'ok' : 'error',
      checks: { database, hookScheduler, oidc },
    };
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

  /** `up` when no provider is configured: there is nothing to reach. */
  private async oidc(): Promise<CheckStatus> {
    const results = await Promise.all(
      this.oidcProviders.discoveryUrls().map((url) => this.discovery(url)),
    );
    return results.every((status) => status === 'up') ? 'up' : 'down';
  }

  private async discovery(url: string): Promise<CheckStatus> {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(OIDC_TIMEOUT_MS),
      });
      // Only the status matters: free the connection without reading.
      await response.body?.cancel();
      return response.ok ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }
}
