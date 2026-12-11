import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../database/database.options.js';
import { Hook, User, Workflow } from '../database/entities/index.js';
import { HookClaimer } from './hook-claimer.js';
import type { HookHandler } from './hook-handler.js';
import { HookScheduler } from './hook-scheduler.service.js';
import { SchedulerRegistry } from '@nestjs/schedule';

// Needs a PostgreSQL 18 server, like the other e2e tests: the test creates
// its own database from `DATABASE_URL` and drops it at the end.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error(
    'DATABASE_URL is not set: the hook scheduler e2e test needs it',
  );
}

const testDbName = `area_test_${randomUUID().replaceAll('-', '')}`;
const LEASE_MS = 60_000;

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

async function withAdmin(sql: string): Promise<void> {
  const admin = new DataSource({ type: 'postgres', url: baseUrl });
  await admin.initialize();
  try {
    await admin.query(sql);
  } finally {
    await admin.destroy();
  }
}

/** One server instance: its own connection pool. */
async function connect(): Promise<DataSource> {
  const db = new DataSource(
    databaseOptions(withDatabase(baseUrl!, testDbName)),
  );
  return db.initialize();
}

describe('hook scheduler on PostgreSQL (e2e)', () => {
  // Two "instances" sharing the database.
  let dbA: DataSource;
  let dbB: DataSource;
  let workerA: HookClaimer;
  let workerB: HookClaimer;
  let userId: string;

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    dbA = await connect();
    await dbA.runMigrations();
    dbB = await connect();
    workerA = new HookClaimer(dbA);
    workerB = new HookClaimer(dbB);
    const user = await dbA
      .getRepository(User)
      .save({ email: `${randomUUID()}@example.com` });
    userId = user.id;
  });

  afterAll(async () => {
    await dbA?.destroy();
    await dbB?.destroy();
    await withAdmin(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  });

  beforeEach(async () => {
    await dbA.query('TRUNCATE workflows CASCADE');
  });

  async function saveHooks(
    count: number,
    overrides: { enabled?: boolean; nextPollAt?: Date; leaseUntil?: Date } = {},
  ): Promise<string[]> {
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const workflow = await dbA.getRepository(Workflow).save({
        userId,
        name: `hook ${i}`,
        enabled: overrides.enabled ?? true,
        definition: {},
      });
      const hook = await dbA.getRepository(Hook).save({
        workflowId: workflow.id,
        nextPollAt: overrides.nextPollAt ?? new Date(Date.now() - 1000),
        leaseUntil: overrides.leaseUntil ?? null,
      });
      ids.push(hook.id);
    }
    return ids;
  }

  /** Claims small batches until nothing is left; returns what it got. */
  async function drain(worker: HookClaimer): Promise<string[]> {
    const got: string[] = [];
    for (;;) {
      const hooks = await worker.claimDue(3, LEASE_MS);
      if (hooks.length === 0) return got;
      got.push(...hooks.map((h) => h.id));
    }
  }

  it('two workers never pick the same hook', async () => {
    const ids = await saveHooks(30);

    const [a, b] = await Promise.all([drain(workerA), drain(workerB)]);

    const all = [...a, ...b];
    expect(new Set(all).size).toBe(all.length);
    expect(all.toSorted()).toEqual(ids.toSorted());
  });

  it('skips hooks locked by another worker instead of waiting', async () => {
    const ids = await saveHooks(4);
    const runner = dbA.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      // Worker A is in the middle of claiming the first two hooks.
      await runner.query('SELECT id FROM hooks WHERE id = ANY($1) FOR UPDATE', [
        ids.slice(0, 2),
      ]);

      const got = await workerB.claimDue(10, LEASE_MS);

      expect(got.map((h) => h.id).toSorted()).toEqual(ids.slice(2).toSorted());
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });

  it('sets a lease on claimed hooks so they are not claimed twice', async () => {
    const [id] = await saveHooks(1);

    const [claimed] = await workerA.claimDue(10, LEASE_MS);

    expect(claimed.id).toBe(id);
    expect(claimed.workflowId).toEqual(expect.any(String));
    expect(claimed.leaseUntil!.getTime()).toBeGreaterThan(
      Date.now() + LEASE_MS - 10_000,
    );
    await expect(workerB.claimDue(10, LEASE_MS)).resolves.toEqual([]);
  });

  it('claims a hook again once its lease has expired', async () => {
    const [id] = await saveHooks(1, {
      leaseUntil: new Date(Date.now() - 1000),
    });

    const got = await workerA.claimDue(10, LEASE_MS);

    expect(got.map((h) => h.id)).toEqual([id]);
  });

  it('ignores hooks of disabled workflows and hooks not due yet', async () => {
    await saveHooks(2, { enabled: false });
    await saveHooks(2, { nextPollAt: new Date(Date.now() + 60_000) });
    const due = await saveHooks(1);

    const got = await workerA.claimDue(10, LEASE_MS);

    expect(got.map((h) => h.id)).toEqual(due);
  });

  it('claims at most the batch size, oldest due first', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ids.push(
        ...(await saveHooks(1, {
          nextPollAt: new Date(Date.now() - (10 - i) * 1000),
        })),
      );
    }

    const got = await workerA.claimDue(2, LEASE_MS);

    expect(got.map((h) => h.id)).toEqual(ids.slice(0, 2));
  });

  it('a scheduler tick polls the due hooks and schedules the next poll', async () => {
    const [ok, broken] = await saveHooks(2);
    const polled: string[] = [];
    const handler: HookHandler = {
      poll: (hook) => {
        polled.push(hook.id);
        return hook.id === broken
          ? Promise.reject(new Error('service down'))
          : Promise.resolve();
      },
    };
    const scheduler = new HookScheduler(
      workerA,
      new SchedulerRegistry(),
      handler,
      { pollIntervalMs: 30_000, leaseMs: LEASE_MS, batchSize: 10 },
    );

    await expect(scheduler.tick()).resolves.toBe(2);

    expect(polled.toSorted()).toEqual([ok, broken].toSorted());
    const hooks = await dbA.getRepository(Hook).findBy({});
    for (const row of hooks) {
      expect(row.leaseUntil).toBeNull();
      expect(row.lastPolledAt).toBeInstanceOf(Date);
      expect(row.nextPollAt.getTime()).toBeGreaterThan(Date.now() + 20_000);
      expect(row.lastError).toBe(row.id === broken ? 'service down' : null);
    }
    // Nothing is due any more.
    await expect(scheduler.tick()).resolves.toBe(0);
  });
});
