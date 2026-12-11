// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { Injectable } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { DatabaseModule } from '../database/database.module.js';
import { Run, User, Workflow } from '../database/entities/index.js';
import type { ObjectSchema } from '../nodes/node-schema.js';
import type { ReactionNode } from '../nodes/node.types.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { EchoReaction } from '../nodes/testing/echo.reaction.js';
import { EngineModule } from './engine.module.js';
import { WorkflowEngine } from './workflow-engine.service.js';

// Needs a PostgreSQL 18 server, like the schema e2e test: the test creates
// its own database from `DATABASE_URL` and drops it at the end.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set: the engine e2e test needs it');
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

/** Test-only REAction that always fails. */
@Injectable()
class BrokenReaction implements ReactionNode {
  readonly kind = 'reaction';
  readonly service = 'test';
  readonly name = 'broken';
  readonly description = 'Always fails.';
  readonly params: ObjectSchema = { type: 'object', properties: {} };
  readonly output: ObjectSchema = { type: 'object', properties: {} };

  execute(): Promise<Record<string, unknown>> {
    return Promise.reject(new Error('boom'));
  }
}

describe('workflow engine on PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;
  let db: DataSource;
  let engine: WorkflowEngine;
  let userId: string;

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    process.env.DATABASE_URL = withDatabase(baseUrl, testDbName);
    moduleRef = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        NodesModule.forRoot([EchoReaction, BrokenReaction]),
        EngineModule,
      ],
    }).compile();
    await moduleRef.init();
    db = moduleRef.get(DataSource);
    engine = moduleRef.get(WorkflowEngine);
    const user = await db
      .getRepository(User)
      .save({ email: `${randomUUID()}@example.com` });
    userId = user.id;
  });

  afterAll(async () => {
    await moduleRef?.close();
    process.env.DATABASE_URL = baseUrl;
    await withAdmin(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  });

  function saveWorkflow(reactions: string[]): Promise<Workflow> {
    return db.getRepository(Workflow).save({
      userId,
      name: 'engine',
      definition: {
        version: 1,
        trigger: { id: 'trigger', service: 'test', action: 'tick', params: {} },
        condition: null,
        then: reactions.map((reaction, i) => ({
          id: `step_${i}`,
          service: 'test',
          reaction,
          params: { text: `hello ${i}` },
        })),
        else: [],
      },
    });
  }

  it('stores a succeeded run with its steps in order', async () => {
    const workflow = await saveWorkflow(['echo', 'echo']);

    const { id } = await engine.run(workflow.id, { payload: {} });

    const row = await db.getRepository(Run).findOneByOrFail({ id });
    expect(row).toMatchObject({
      workflowId: workflow.id,
      eventId: null,
      status: 'succeeded',
      branch: 'then',
      error: null,
    });
    expect(row.finishedAt).toBeInstanceOf(Date);
    expect(row.steps).toEqual([
      expect.objectContaining({
        id: 'step_0',
        status: 'succeeded',
        output: { text: 'hello 0' },
      }),
      expect.objectContaining({
        id: 'step_1',
        status: 'succeeded',
        output: { text: 'hello 1' },
      }),
    ]);
  });

  it('stores a failed run with the failing and skipped steps', async () => {
    const workflow = await saveWorkflow(['echo', 'broken', 'echo']);

    const { id } = await engine.run(workflow.id, { payload: {} });

    const row = await db.getRepository(Run).findOneByOrFail({ id });
    expect(row.status).toBe('failed');
    expect(row.error).toBe('Step step_1 failed: boom');
    expect(row.steps).toEqual([
      expect.objectContaining({ id: 'step_0', status: 'succeeded' }),
      expect.objectContaining({
        id: 'step_1',
        status: 'failed',
        error: 'boom',
      }),
      expect.objectContaining({ id: 'step_2', status: 'skipped' }),
    ]);
  });
});
