import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import {
  DATABASE_TIMEOUT_MS,
  HealthController,
  HOOK_SCHEDULER_INTERVAL,
} from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;
  let query: ReturnType<typeof vi.fn>;
  let doesExist: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    query = vi.fn().mockResolvedValue([{ '?column?': 1 }]);
    doesExist = vi.fn().mockReturnValue(true);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: { query } },
        { provide: SchedulerRegistry, useValue: { doesExist } },
      ],
    }).compile();

    controller = module.get(HealthController);
  });

  /** Runs the check and returns the 503 it throws. */
  async function failure(): Promise<ServiceUnavailableException> {
    const error: unknown = await controller.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    return error as ServiceUnavailableException;
  }

  it('reports every dependency as up', async () => {
    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      checks: { database: 'up', hookScheduler: 'up' },
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
    expect(doesExist).toHaveBeenCalledWith('interval', HOOK_SCHEDULER_INTERVAL);
  });

  it('answers 503 when the database fails, without the error', async () => {
    query.mockRejectedValue(
      new Error('connect ECONNREFUSED postgres://area:secret@db:5432/area'),
    );

    const error = await failure();

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.getResponse()).toEqual({
      status: 'error',
      checks: { database: 'down', hookScheduler: 'up' },
    });
    expect(JSON.stringify(error.getResponse())).not.toMatch(
      /secret|ECONNREFUSED|postgres:/,
    );
  });

  it('answers 503 in under 1 s when the database hangs', async () => {
    // Real timers: the point is the time the caller actually waits.
    query.mockReturnValue(new Promise(() => {}));

    const start = performance.now();
    const error = await failure();
    const elapsed = performance.now() - start;

    expect(elapsed).toBeGreaterThanOrEqual(DATABASE_TIMEOUT_MS - 10);
    expect(elapsed).toBeLessThan(1000);
    const body = error.getResponse() as Record<string, unknown>;
    expect(body).toEqual({
      status: 'error',
      checks: { database: 'down', hookScheduler: 'up' },
    });
    // Only the documented fields, nothing added by the exception.
    expect(Object.keys(body).sort()).toEqual(['checks', 'status']);
    expect(Object.keys(body.checks as object).sort()).toEqual([
      'database',
      'hookScheduler',
    ]);
  });

  it('answers 503 when the hook scheduler is not running', async () => {
    doesExist.mockReturnValue(false);

    const error = await failure();

    expect(error.getResponse()).toEqual({
      status: 'error',
      checks: { database: 'up', hookScheduler: 'down' },
    });
  });
});
