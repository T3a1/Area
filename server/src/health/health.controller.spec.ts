import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import {
  DATABASE_TIMEOUT_MS,
  HealthController,
  HOOK_SCHEDULER_INTERVAL,
  OIDC_TIMEOUT_MS,
} from './health.controller.js';
import { GOOGLE_DISCOVERY_URL, OidcProviders } from './oidc-providers.js';

describe('HealthController', () => {
  let controller: HealthController;
  let query: ReturnType<typeof vi.fn>;
  let doesExist: ReturnType<typeof vi.fn>;
  let discoveryUrls: ReturnType<typeof vi.fn>;
  let fetch: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    query = vi.fn().mockResolvedValue([{ '?column?': 1 }]);
    doesExist = vi.fn().mockReturnValue(true);
    discoveryUrls = vi.fn().mockReturnValue([GOOGLE_DISCOVERY_URL]);
    fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: DataSource, useValue: { query } },
        { provide: SchedulerRegistry, useValue: { doesExist } },
        { provide: OidcProviders, useValue: { discoveryUrls } },
      ],
    }).compile();

    controller = module.get(HealthController);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
      checks: { database: 'up', hookScheduler: 'up', oidc: 'up' },
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
    expect(doesExist).toHaveBeenCalledWith('interval', HOOK_SCHEDULER_INTERVAL);
    expect(fetch).toHaveBeenCalledWith(GOOGLE_DISCOVERY_URL, expect.anything());
  });

  it('answers 503 when the database fails, without the error', async () => {
    query.mockRejectedValue(
      new Error('connect ECONNREFUSED postgres://area:secret@db:5432/area'),
    );

    const error = await failure();

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.getResponse()).toEqual({
      status: 'error',
      checks: { database: 'down', hookScheduler: 'up', oidc: 'up' },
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
      checks: { database: 'down', hookScheduler: 'up', oidc: 'up' },
    });
    // Only the documented fields, nothing added by the exception.
    expect(Object.keys(body).sort()).toEqual(['checks', 'status']);
    expect(Object.keys(body.checks as object).sort()).toEqual([
      'database',
      'hookScheduler',
      'oidc',
    ]);
  });

  it('answers 503 when the hook scheduler is not running', async () => {
    doesExist.mockReturnValue(false);

    const error = await failure();

    expect(error.getResponse()).toEqual({
      status: 'error',
      checks: { database: 'up', hookScheduler: 'down', oidc: 'up' },
    });
  });

  describe('oidc', () => {
    it('is up when no provider is configured, without any request', async () => {
      discoveryUrls.mockReturnValue([]);

      await expect(controller.check()).resolves.toMatchObject({
        checks: { oidc: 'up' },
      });
      expect(fetch).not.toHaveBeenCalled();
    });

    it('is down when discovery answers an error, and stays a 200', async () => {
      fetch.mockResolvedValue(new Response('oops', { status: 500 }));

      await expect(controller.check()).resolves.toEqual({
        status: 'ok',
        checks: { database: 'up', hookScheduler: 'up', oidc: 'down' },
      });
    });

    it('is down on a network error, without the error', async () => {
      fetch.mockRejectedValue(
        new TypeError(
          'fetch failed: getaddrinfo ENOTFOUND accounts.google.com',
        ),
      );

      const body = await controller.check();

      expect(body.checks.oidc).toBe('down');
      expect(JSON.stringify(body)).not.toMatch(/ENOTFOUND|google|https?:/);
    });

    it('is down in under 1 s when discovery hangs', async () => {
      // Never answers; only the abort signal can end it.
      fetch.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(init.signal?.reason),
            );
          }),
      );

      const start = performance.now();
      const body = await controller.check();
      const elapsed = performance.now() - start;

      expect(elapsed).toBeGreaterThanOrEqual(OIDC_TIMEOUT_MS - 10);
      expect(elapsed).toBeLessThan(1000);
      expect(body).toEqual({
        status: 'ok',
        checks: { database: 'up', hookScheduler: 'up', oidc: 'down' },
      });
    });

    it('answers in under 1 s when the database and discovery both hang', async () => {
      query.mockReturnValue(new Promise(() => {}));
      fetch.mockImplementation(
        (_url: string, init: RequestInit) =>
          new Promise((_, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(init.signal?.reason),
            );
          }),
      );

      const start = performance.now();
      const error = await failure();

      expect(performance.now() - start).toBeLessThan(1000);
      expect(error.getResponse()).toEqual({
        status: 'error',
        checks: { database: 'down', hookScheduler: 'up', oidc: 'down' },
      });
    });
  });
});
