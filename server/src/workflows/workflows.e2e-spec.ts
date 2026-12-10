import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { DatabaseModule } from '../database/database.module.js';
import { User, Workflow } from '../database/entities/index.js';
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
});
