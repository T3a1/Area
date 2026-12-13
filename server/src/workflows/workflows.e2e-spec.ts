import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { DatabaseModule } from '../database/database.module.js';
import { Run, User, Workflow } from '../database/entities/index.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { DEMO_NODES } from './testing/demo-nodes.js';
import {
  TEST_USER_HEADER,
  demoDefinition,
  useTestUser,
} from './testing/workflow-fixtures.js';
import { WorkflowsModule } from './workflows.module.js';

// Needs a PostgreSQL 18 server, like the schema e2e test: the test creates
// its own database from `DATABASE_URL` and drops it at the end.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set: the workflows e2e test needs it');
}

const testDbName = `area_test_${randomUUID().replaceAll('-', '')}`;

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

describe('/workflows on PostgreSQL (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    process.env.DATABASE_URL = withDatabase(baseUrl, testDbName);
    const module = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        NodesModule.forRoot(DEMO_NODES),
        WorkflowsModule,
      ],
    }).compile();
    app = module.createNestApplication();
    useTestUser(app);
    await app.init();
    db = module.get(DataSource);

    const users = db.getRepository(User);
    alice = (await users.save({ email: `${randomUUID()}@example.com` })).id;
    bob = (await users.save({ email: `${randomUUID()}@example.com` })).id;
  });

  afterAll(async () => {
    await app?.close();
    process.env.DATABASE_URL = baseUrl;
    await withAdmin(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  });

  const http = () => request(app.getHttpServer());

  it('stores the ADR-0008 document in the definition column', async () => {
    const { body } = await http()
      .post('/workflows')
      .set(TEST_USER_HEADER, alice)
      .send({ name: 'Bug triage', definition: demoDefinition() })
      .expect(201);

    const row = await db
      .getRepository(Workflow)
      .findOneByOrFail({ id: body.id });
    expect(row).toMatchObject({
      userId: alice,
      name: 'Bug triage',
      enabled: true,
      definition: demoDefinition(),
    });
  });

  it('runs the full lifecycle for the owner only', async () => {
    const { body: created } = await http()
      .post('/workflows')
      .set(TEST_USER_HEADER, alice)
      .send({ name: 'Lifecycle', definition: demoDefinition() })
      .expect(201);
    const url = `/workflows/${created.id}`;

    await http().get(url).set(TEST_USER_HEADER, bob).expect(404);
    await http().delete(url).set(TEST_USER_HEADER, bob).expect(404);

    const { body: renamed } = await http()
      .patch(url)
      .set(TEST_USER_HEADER, alice)
      .send({ name: 'Renamed' })
      .expect(200);
    expect(renamed.name).toBe('Renamed');
    expect(new Date(renamed.updatedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(created.updatedAt).getTime(),
    );

    const { body: disabled } = await http()
      .post(`${url}/disable`)
      .set(TEST_USER_HEADER, alice)
      .expect(200);
    expect(disabled.enabled).toBe(false);

    const { body: list } = await http()
      .get('/workflows')
      .set(TEST_USER_HEADER, bob)
      .expect(200);
    expect(list).toEqual([]);

    await http().delete(url).set(TEST_USER_HEADER, alice).expect(204);
    expect(await db.getRepository(Workflow).countBy({ id: created.id })).toBe(
      0,
    );
  });

  it('returns the latest run of each workflow, and only for its owner', async () => {
    const create = async (user: string, name: string) =>
      (
        await http()
          .post('/workflows')
          .set(TEST_USER_HEADER, user)
          .send({ name, definition: demoDefinition() })
          .expect(201)
      ).body as { id: string };
    const ran = await create(alice, 'Ran');
    const never = await create(alice, 'Never');
    const bobs = await create(bob, 'Bob');

    const runs = db.getRepository(Run);
    await runs.insert([
      {
        workflowId: ran.id,
        status: 'succeeded',
        startedAt: new Date('2026-12-10T10:00:00Z'),
        finishedAt: new Date('2026-12-10T10:00:02Z'),
      },
      {
        workflowId: ran.id,
        status: 'running',
        startedAt: new Date('2026-12-12T10:00:00Z'),
        finishedAt: null,
      },
      {
        workflowId: ran.id,
        status: 'failed',
        startedAt: new Date('2026-12-11T10:00:00Z'),
        finishedAt: new Date('2026-12-11T10:00:01Z'),
      },
      {
        workflowId: bobs.id,
        status: 'failed',
        startedAt: new Date('2026-12-13T10:00:00Z'),
        finishedAt: new Date('2026-12-13T10:00:01Z'),
        needsReconnect: 'github',
      },
    ]);

    const { body: list } = await http()
      .get('/workflows')
      .set(TEST_USER_HEADER, alice)
      .expect(200);
    const byId = new Map(
      (list as { id: string; lastRun: unknown }[]).map((w) => [
        w.id,
        w.lastRun,
      ]),
    );
    expect(byId.get(ran.id)).toEqual({
      status: 'running',
      startedAt: '2026-12-12T10:00:00.000Z',
      finishedAt: null,
      needsReconnect: null,
    });
    expect(byId.get(never.id)).toBeNull();
    expect(byId.has(bobs.id)).toBe(false);

    const { body: one } = await http()
      .get(`/workflows/${bobs.id}`)
      .set(TEST_USER_HEADER, bob)
      .expect(200);
    expect(one.lastRun).toMatchObject({
      status: 'failed',
      needsReconnect: 'github',
    });
  });

  it('pages the run history on (started_at, id), for the owner only', async () => {
    const { body: wf } = await http()
      .post('/workflows')
      .set(TEST_USER_HEADER, alice)
      .send({ name: 'History', definition: demoDefinition() })
      .expect(201);
    const sameInstant = new Date('2026-12-12T10:00:00Z');
    const runs = db.getRepository(Run);
    // Three runs share one start time: only the id orders them.
    await runs.insert([
      {
        workflowId: wf.id,
        status: 'succeeded',
        startedAt: new Date('2026-12-10T10:00:00Z'),
        finishedAt: new Date('2026-12-10T10:00:01Z'),
        branch: 'then',
        steps: [
          {
            id: 'notify',
            service: 'discord',
            reaction: 'post_message',
            status: 'succeeded',
            startedAt: '2026-12-10T10:00:00.000Z',
            finishedAt: '2026-12-10T10:00:01.000Z',
            output: { messageId: '42' },
          },
        ],
      },
      { workflowId: wf.id, status: 'failed', startedAt: sameInstant },
      { workflowId: wf.id, status: 'failed', startedAt: sameInstant },
      { workflowId: wf.id, status: 'running', startedAt: sameInstant },
    ]);

    const seen: { id: string; startedAt: string }[] = [];
    let before: string | null = null;
    do {
      const url: string =
        `/workflows/${wf.id}/runs?limit=2` +
        (before ? `&before=${before}` : '');
      const { body } = await http()
        .get(url)
        .set(TEST_USER_HEADER, alice)
        .expect(200);
      seen.push(...body.runs);
      before = body.nextBefore;
    } while (before);

    expect(seen).toHaveLength(4);
    expect(new Set(seen.map((r) => r.id)).size).toBe(4);
    const tied = seen.slice(0, 3).map((r) => r.id);
    expect(tied).toEqual([...tied].sort().reverse());
    expect(seen[3]).toMatchObject({
      status: 'succeeded',
      branch: 'then',
      steps: [
        {
          id: 'notify',
          service: 'discord',
          reaction: 'post_message',
          status: 'succeeded',
          error: null,
        },
      ],
    });
    expect(JSON.stringify(seen)).not.toContain('messageId');

    await http()
      .get(`/workflows/${wf.id}/runs`)
      .set(TEST_USER_HEADER, bob)
      .expect(404);
  });
});
