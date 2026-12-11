// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { Injectable } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { DatabaseModule } from '../database/database.module.js';
import {
  Event,
  Hook,
  Run,
  User,
  Workflow,
} from '../database/entities/index.js';
import { EngineModule } from '../engine/engine.module.js';
import type { ObjectSchema } from '../nodes/node-schema.js';
import type { ActionNode, PollResult } from '../nodes/node.types.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { EchoReaction } from '../nodes/testing/echo.reaction.js';
import { HookClaimer } from './hook-claimer.js';
import { HookPoller } from './hook-poller.js';

// Needs a PostgreSQL 18 server, like the other e2e tests: the test creates
// its own database from `DATABASE_URL` and drops it at the end.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set: the hook poller e2e test needs it');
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

/** Test-only Action: returns what the test scripted, logs the cursors. */
@Injectable()
class TickAction implements ActionNode {
  static next: PollResult = { events: [], cursor: null };
  static cursors: (Record<string, unknown> | null)[] = [];

  readonly kind = 'action';
  readonly service = 'test';
  readonly name = 'tick';
  readonly description = 'Scripted test trigger.';
  readonly params: ObjectSchema = { type: 'object', properties: {} };
  readonly output: ObjectSchema = {
    type: 'object',
    properties: { text: { type: 'string' } },
  };

  poll(
    _params: Record<string, unknown>,
    cursor: Record<string, unknown> | null,
  ): Promise<PollResult> {
    TickAction.cursors.push(cursor);
    return Promise.resolve(TickAction.next);
  }
}

describe('hook poller on PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;
  let db: DataSource;
  let poller: HookPoller;
  let claimer: HookClaimer;
  let userId: string;

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    process.env.DATABASE_URL = withDatabase(baseUrl, testDbName);
    moduleRef = await Test.createTestingModule({
      imports: [
        DatabaseModule,
        NodesModule.forRoot([TickAction, EchoReaction]),
        EngineModule,
      ],
      providers: [HookPoller, HookClaimer],
    }).compile();
    await moduleRef.init();
    db = moduleRef.get(DataSource);
    poller = moduleRef.get(HookPoller);
    claimer = moduleRef.get(HookClaimer);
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

  beforeEach(async () => {
    await db.query('TRUNCATE workflows CASCADE');
    TickAction.next = { events: [], cursor: null };
    TickAction.cursors = [];
  });

  function saveWorkflow(enabled = true): Promise<Workflow> {
    return db.getRepository(Workflow).save({
      userId,
      name: 'poller',
      enabled,
      definition: {
        version: 1,
        trigger: { id: 'trigger', service: 'test', action: 'tick', params: {} },
        condition: null,
        then: [
          {
            id: 'echo',
            service: 'test',
            reaction: 'echo',
            params: { text: '{{ trigger.text }}' },
          },
        ],
        else: [],
      },
    });
  }

  /** Creates the workflow's hook and polls it once, like the scheduler. */
  async function pollOnce(workflow: Workflow, next: PollResult): Promise<void> {
    TickAction.next = next;
    await claimer.ensureHooks();
    const hook = await db
      .getRepository(Hook)
      .findOneByOrFail({ workflowId: workflow.id });
    await poller.poll(hook);
  }

  function event(id: string, text = id) {
    return { externalId: id, payload: { text } };
  }

  it('the same event twice gives one stored event and one run', async () => {
    const workflow = await saveWorkflow();

    await pollOnce(workflow, {
      events: [event('42'), event('42')],
      cursor: { last: 42 },
    });
    await pollOnce(workflow, { events: [event('42')], cursor: { last: 42 } });

    const events = await db.getRepository(Event).find({});
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      externalEventId: '42',
      status: 'done',
      attempts: 1,
    });
    const runs = await db
      .getRepository(Run)
      .findBy({ workflowId: workflow.id });
    expect(runs).toHaveLength(1);
    expect(runs[0].eventId).toBe(events[0].id);
  });

  it('persists the cursor and gives it back at the next poll', async () => {
    const workflow = await saveWorkflow();

    await pollOnce(workflow, { events: [], cursor: { last: 1 } });
    await pollOnce(workflow, { events: [event('2')], cursor: { last: 2 } });
    await pollOnce(workflow, { events: [], cursor: { last: 2 } });

    expect(TickAction.cursors).toEqual([null, { last: 1 }, { last: 2 }]);
    const hook = await db
      .getRepository(Hook)
      .findOneByOrFail({ workflowId: workflow.id });
    expect(hook.cursor).toEqual({
      trigger: { service: 'test', action: 'tick', params: {} },
      state: { last: 2 },
    });
  });

  it('a new event starts one run with the event as trigger output', async () => {
    const workflow = await saveWorkflow();

    await pollOnce(workflow, {
      events: [event('a', 'first'), event('b', 'second')],
      cursor: { last: 'b' },
    });

    const runs = await db.getRepository(Run).find({
      where: { workflowId: workflow.id },
      order: { startedAt: 'ASC' },
    });
    expect(runs.map((r) => r.status)).toEqual(['succeeded', 'succeeded']);
    expect(runs.map((r) => (r.steps[0] as { output: unknown }).output)).toEqual(
      [{ text: 'first' }, { text: 'second' }],
    );
  });

  it('starts again from null when the trigger changed', async () => {
    const workflow = await saveWorkflow();
    await pollOnce(workflow, { events: [], cursor: { last: 1 } });
    const definition = workflow.definition as {
      trigger: { params: Record<string, unknown> };
    };
    definition.trigger.params = { other: true };
    await db
      .getRepository(Workflow)
      .update(workflow.id, { definition: workflow.definition });

    await pollOnce(workflow, { events: [], cursor: { last: 9 } });

    expect(TickAction.cursors).toEqual([null, null]);
  });

  it('runs an event left pending by an earlier poll', async () => {
    const workflow = await saveWorkflow();
    await claimer.ensureHooks();
    const hook = await db
      .getRepository(Hook)
      .findOneByOrFail({ workflowId: workflow.id });
    // Stored, then the server stopped before its run.
    await db.getRepository(Event).save({
      hookId: hook.id,
      externalEventId: 'left-over',
      payload: { text: 'late' },
    });

    await pollOnce(workflow, { events: [], cursor: null });

    const [stored] = await db.getRepository(Event).find({});
    expect(stored.status).toBe('done');
    const runs = await db.getRepository(Run).findBy({ eventId: stored.id });
    expect(runs).toHaveLength(1);
  });

  it('creates one hook per enabled workflow, none for a disabled one', async () => {
    const enabled = await saveWorkflow(true);
    await saveWorkflow(false);

    await claimer.ensureHooks();
    await claimer.ensureHooks();

    const hooks = await db.getRepository(Hook).find({});
    expect(hooks.map((h) => h.workflowId)).toEqual([enabled.id]);
    expect(hooks[0].nextPollAt.getTime()).toBeLessThanOrEqual(Date.now());
  });
});
