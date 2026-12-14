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

  afterEach(() => {
    vi.useRealTimers();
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

  it('answers 503 within the timeout when the database hangs', async () => {
    vi.useFakeTimers();
    query.mockReturnValue(new Promise(() => {}));

    const answer = failure();
    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);
    const error = await answer;

    expect(DATABASE_TIMEOUT_MS).toBeLessThan(1000);
    expect(error.getResponse()).toEqual({
      status: 'error',
      checks: { database: 'down', hookScheduler: 'up' },
    });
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
