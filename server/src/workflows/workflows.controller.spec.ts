// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Run, type RunStatus, Workflow } from '../database/entities/index.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { DEMO_NODES } from './testing/demo-nodes.js';
import {
  TEST_USER_HEADER,
  demoDefinition,
  useTestUser,
} from './testing/workflow-fixtures.js';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowValidator } from './workflow-validator.js';
import {
  LAST_RUNS_SQL,
  RUNS_PAGE_SQL,
  WorkflowsService,
} from './workflows.service.js';
import type { StepRecord } from '../engine/run-step.js';

/** The repository methods the service uses, over an array. */
class InMemoryWorkflows {
  rows: Workflow[] = [];

  create(data: Partial<Workflow>): Workflow {
    return Object.assign(new Workflow(), data);
  }

  async save(workflow: Workflow): Promise<Workflow> {
    const now = new Date();
    if (!workflow.id) {
      Object.assign(workflow, { id: randomUUID(), createdAt: now });
      this.rows.push(workflow);
    }
    workflow.updatedAt = now;
    return workflow;
  }

  async find({ where }: { where: { userId: string } }): Promise<Workflow[]> {
    return this.rows.filter((w) => w.userId === where.userId);
  }

  async findOneBy(where: { id: string; userId: string }) {
    return (
      this.rows.find((w) => w.id === where.id && w.userId === where.userId) ??
      null
    );
  }

  async delete(where: { id: string; userId: string }) {
    const before = this.rows.length;
    this.rows = this.rows.filter(
      (w) => !(w.id === where.id && w.userId === where.userId),
    );
    return { affected: before - this.rows.length, raw: [] };
  }
}

interface FakeRun {
  id: string;
  workflowId: string;
  status: RunStatus;
  branch?: 'then' | 'else' | null;
  steps?: StepRecord[];
  error?: string | null;
  startedAt: Date;
  finishedAt: Date | null;
}

/**
 * Stands in for `runs`: answers the two run queries of the service from an
 * array. The SQL itself is tested against PostgreSQL in the e2e test.
 */
class InMemoryRuns {
  rows: FakeRun[] = [];

  addAll(...runs: (Omit<FakeRun, 'id'> & { id?: string })[]) {
    for (const run of runs) this.rows.push({ id: randomUUID(), ...run });
  }

  /** Newest first, ties broken by id, like the SQL. */
  private of(workflowId: string) {
    return this.rows
      .filter((r) => r.workflowId === workflowId)
      .sort(
        (a, b) =>
          b.startedAt.getTime() - a.startedAt.getTime() ||
          (b.id > a.id ? 1 : -1),
      );
  }

  async query(sql: string, params: unknown[]) {
    if (sql === LAST_RUNS_SQL) {
      const [ids] = params as [string[]];
      return ids.flatMap((id) => {
        const latest = this.of(id)[0];
        return latest
          ? [
              {
                workflow_id: id,
                status: latest.status,
                started_at: latest.startedAt,
                finished_at: latest.finishedAt,
              },
            ]
          : [];
      });
    }
    if (sql === RUNS_PAGE_SQL) {
      const [id, before, size] = params as [string, string | null, number];
      let runs = this.of(id);
      if (before) {
        const at = runs.findIndex((r) => r.id === before);
        runs = at === -1 ? [] : runs.slice(at + 1);
      }
      return runs.slice(0, size).map((r) => ({
        id: r.id,
        status: r.status,
        branch: r.branch ?? null,
        steps: r.steps ?? [],
        error: r.error ?? null,
        started_at: r.startedAt,
        finished_at: r.finishedAt,
      }));
    }
    throw new Error(`unexpected SQL: ${sql}`);
  }
}

describe('/workflows', () => {
  let app: INestApplication<App>;
  const alice = randomUUID();
  const bob = randomUUID();
  let runs: InMemoryRuns;

  beforeEach(async () => {
    runs = new InMemoryRuns();
    const module = await Test.createTestingModule({
      imports: [NodesModule.forRoot(DEMO_NODES)],
      controllers: [WorkflowsController],
      providers: [
        WorkflowsService,
        WorkflowValidator,
        {
          provide: getRepositoryToken(Workflow),
          useValue: new InMemoryWorkflows(),
        },
        { provide: getRepositoryToken(Run), useValue: runs },
      ],
    }).compile();
    app = module.createNestApplication();
    useTestUser(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const as = (user: string) => ({
    get: (url: string) =>
      request(app.getHttpServer()).get(url).set(TEST_USER_HEADER, user),
    post: (url: string) =>
      request(app.getHttpServer()).post(url).set(TEST_USER_HEADER, user),
    patch: (url: string) =>
      request(app.getHttpServer()).patch(url).set(TEST_USER_HEADER, user),
    delete: (url: string) =>
      request(app.getHttpServer()).delete(url).set(TEST_USER_HEADER, user),
  });

  async function createFor(user: string, name = 'Bug triage') {
    const response = await as(user)
      .post('/workflows')
      .send({ name, definition: demoDefinition() })
      .expect(201);
    return response.body as { id: string; enabled: boolean };
  }

  it('answers 401 without an authenticated user', async () => {
    await request(app.getHttpServer()).get('/workflows').expect(401);
    await request(app.getHttpServer())
      .post('/workflows')
      .send({ name: 'x', definition: demoDefinition() })
      .expect(401);
  });

  it('creates a workflow, enabled by default, and reads it back', async () => {
    const created = await createFor(alice);
    expect(created.enabled).toBe(true);

    const { body } = await as(alice)
      .get(`/workflows/${created.id}`)
      .expect(200);
    expect(body).toMatchObject({
      id: created.id,
      name: 'Bug triage',
      enabled: true,
      definition: demoDefinition(),
    });
    expect(body.createdAt).toEqual(expect.any(String));
  });

  it('stores a missing condition as null and a missing else as []', async () => {
    const { condition: _c, else: _e, ...definition } = demoDefinition();
    const { body } = await as(alice)
      .post('/workflows')
      .send({ name: 'Minimal', enabled: false, definition })
      .expect(201);
    expect(body.enabled).toBe(false);
    expect(body.definition.condition).toBeNull();
    expect(body.definition.else).toEqual([]);
  });

  it.each([
    ['an empty name', { name: '' }],
    ['a missing definition', { definition: undefined }],
    ['an unknown version', { definition: { ...demoDefinition(), version: 2 } }],
    [
      'a missing trigger',
      { definition: { ...demoDefinition(), trigger: undefined } },
    ],
    ['an empty then', { definition: { ...demoDefinition(), then: [] } }],
    [
      'an invalid step id',
      {
        definition: {
          ...demoDefinition(),
          then: [{ ...demoDefinition().then[0], id: 'Bad-Id' }],
        },
      },
    ],
    ['an unknown field', { owner: bob }],
  ])('rejects %s with 400', async (_label, override) => {
    await as(alice)
      .post('/workflows')
      .send({ name: 'Bug triage', definition: demoDefinition(), ...override })
      .expect(400);
  });

  it('answers 400 with the path of each DTO error', async () => {
    const { body } = await as(alice)
      .post('/workflows')
      .send({
        name: 'Bug triage',
        definition: { ...demoDefinition(), trigger: { id: 'trigger' } },
      })
      .expect(400);
    expect(body).toMatchObject({
      statusCode: 400,
      message: 'Invalid workflow',
    });
    expect(body.errors).toEqual(
      expect.arrayContaining([
        {
          path: 'definition.trigger.service',
          message: 'service must be a string',
        },
      ]),
    );
  });

  it('answers 400 with the path of each save-time error', async () => {
    const definition = demoDefinition();
    definition.then[0].reaction = 'delete_message';
    definition.then[0].params.content = '{{ trigger.body }}';
    const { body } = await as(alice)
      .post('/workflows')
      .send({ name: 'Bug triage', definition })
      .expect(400);
    expect(body).toEqual({
      statusCode: 400,
      message: 'Invalid workflow',
      errors: [
        {
          path: 'definition.then.0.reaction',
          message: 'unknown REAction "delete_message" for service "discord"',
        },
      ],
    });

    await as(alice).get('/workflows').expect(200, []);
  });

  it('validates the definition on update and keeps the stored one', async () => {
    const { id } = await createFor(alice);
    const definition = demoDefinition();
    definition.then[0].params.content = 'Bug {{ trigger.body }}';

    const { body } = await as(alice)
      .patch(`/workflows/${id}`)
      .send({ definition })
      .expect(400);
    expect(body.errors).toEqual([
      {
        path: 'definition.then.0.params.content',
        message: 'key path "trigger.body": "trigger" does not produce "body"',
      },
    ]);
    const stored = await as(alice).get(`/workflows/${id}`).expect(200);
    expect(stored.body.definition).toEqual(demoDefinition());
  });

  it('lists only the workflows of the current user', async () => {
    await createFor(alice, 'A1');
    await createFor(alice, 'A2');
    await createFor(bob, 'B1');

    const { body } = await as(alice).get('/workflows').expect(200);
    expect(body.map((w: { name: string }) => w.name)).toEqual(['A1', 'A2']);
  });

  it('updates the name and the definition', async () => {
    const { id } = await createFor(alice);
    const definition = { ...demoDefinition(), condition: null };

    const { body } = await as(alice)
      .patch(`/workflows/${id}`)
      .send({ name: 'Renamed', definition })
      .expect(200);
    expect(body).toMatchObject({ name: 'Renamed', definition });
  });

  it('refuses to change enabled through PATCH', async () => {
    const { id } = await createFor(alice);
    await as(alice)
      .patch(`/workflows/${id}`)
      .send({ enabled: false })
      .expect(400);
  });

  it('disables and enables a workflow', async () => {
    const { id } = await createFor(alice);

    const disabled = await as(alice)
      .post(`/workflows/${id}/disable`)
      .expect(200);
    expect(disabled.body.enabled).toBe(false);
    const enabled = await as(alice).post(`/workflows/${id}/enable`).expect(200);
    expect(enabled.body.enabled).toBe(true);
  });

  it('deletes a workflow', async () => {
    const { id } = await createFor(alice);

    await as(alice).delete(`/workflows/${id}`).expect(204);
    await as(alice).get(`/workflows/${id}`).expect(404);
  });

  it("answers 404 on another user's workflow and leaves it unchanged", async () => {
    const { id } = await createFor(bob);

    await as(alice).get(`/workflows/${id}`).expect(404);
    await as(alice)
      .patch(`/workflows/${id}`)
      .send({ name: 'Mine' })
      .expect(404);
    await as(alice).post(`/workflows/${id}/disable`).expect(404);
    await as(alice).delete(`/workflows/${id}`).expect(404);

    const { body } = await as(bob).get(`/workflows/${id}`).expect(200);
    expect(body).toMatchObject({ name: 'Bug triage', enabled: true });
  });

  it('answers 400 on an id that is not a UUID', async () => {
    await as(alice).get('/workflows/not-a-uuid').expect(400);
  });

  describe('lastRun', () => {
    const at = (iso: string) => new Date(iso);

    it('is null on a new workflow and on one that never ran', async () => {
      const { body: created } = await as(alice)
        .post('/workflows')
        .send({ name: 'New', definition: demoDefinition() })
        .expect(201);
      expect(created.lastRun).toBeNull();

      const { body } = await as(alice)
        .get(`/workflows/${created.id}`)
        .expect(200);
      expect(body.lastRun).toBeNull();
    });

    it('is the latest run by start time, on every endpoint that returns a workflow', async () => {
      const { id } = await createFor(alice);
      runs.addAll(
        {
          workflowId: id,
          status: 'succeeded',
          startedAt: at('2026-12-10T10:00:00Z'),
          finishedAt: at('2026-12-10T10:00:02Z'),
        },
        {
          workflowId: id,
          status: 'failed',
          startedAt: at('2026-12-12T08:00:00Z'),
          finishedAt: at('2026-12-12T08:00:01Z'),
        },
        {
          workflowId: id,
          status: 'running',
          startedAt: at('2026-12-11T09:00:00Z'),
          finishedAt: null,
        },
      );
      const expected = {
        status: 'failed',
        startedAt: '2026-12-12T08:00:00.000Z',
        finishedAt: '2026-12-12T08:00:01.000Z',
      };

      const url = `/workflows/${id}`;
      expect((await as(alice).get(url).expect(200)).body.lastRun).toEqual(
        expected,
      );
      expect(
        (await as(alice).patch(url).send({ name: 'Renamed' }).expect(200)).body
          .lastRun,
      ).toEqual(expected);
      expect(
        (await as(alice).post(`${url}/disable`).expect(200)).body.lastRun,
      ).toEqual(expected);
      expect(
        (await as(alice).post(`${url}/enable`).expect(200)).body.lastRun,
      ).toEqual(expected);
    });

    it('gives each workflow of the list its own last run', async () => {
      const ran = await createFor(alice, 'Ran');
      const running = await createFor(alice, 'Running');
      const never = await createFor(alice, 'Never');
      runs.addAll(
        {
          workflowId: ran.id,
          status: 'succeeded',
          startedAt: at('2026-12-10T10:00:00Z'),
          finishedAt: at('2026-12-10T10:00:02Z'),
        },
        {
          workflowId: running.id,
          status: 'running',
          startedAt: at('2026-12-13T10:00:00Z'),
          finishedAt: null,
        },
      );

      const { body } = await as(alice).get('/workflows').expect(200);
      const byId = new Map(
        (body as { id: string; lastRun: unknown }[]).map((w) => [
          w.id,
          w.lastRun,
        ]),
      );
      expect(byId.get(ran.id)).toMatchObject({ status: 'succeeded' });
      expect(byId.get(running.id)).toEqual({
        status: 'running',
        startedAt: '2026-12-13T10:00:00.000Z',
        finishedAt: null,
      });
      expect(byId.get(never.id)).toBeNull();
    });
  });

  describe('GET /workflows/:id/runs', () => {
    const step = (
      id: string,
      status: StepRecord['status'],
      extra: Partial<StepRecord> = {},
    ): StepRecord => ({
      id,
      service: 'github',
      reaction: 'comment',
      status,
      startedAt: status === 'skipped' ? null : '2026-12-12T08:00:00.000Z',
      finishedAt: status === 'skipped' ? null : '2026-12-12T08:00:01.000Z',
      ...extra,
    });

    it('is an empty page for a workflow that never ran', async () => {
      const { id } = await createFor(alice);
      const { body } = await as(alice).get(`/workflows/${id}/runs`).expect(200);
      expect(body).toEqual({ runs: [], nextBefore: null });
    });

    it('returns runs newest first with their steps, without step outputs', async () => {
      const { id } = await createFor(alice);
      runs.addAll(
        {
          workflowId: id,
          status: 'succeeded',
          branch: 'then',
          steps: [step('notify', 'succeeded', { output: { secret: 'x' } })],
          startedAt: new Date('2026-12-10T10:00:00Z'),
          finishedAt: new Date('2026-12-10T10:00:02Z'),
        },
        {
          workflowId: id,
          status: 'failed',
          branch: 'then',
          steps: [
            step('notify', 'failed', { error: 'Discord answered 401' }),
            step('log', 'skipped'),
          ],
          startedAt: new Date('2026-12-12T08:00:00Z'),
          finishedAt: new Date('2026-12-12T08:00:01Z'),
        },
      );

      const { body } = await as(alice).get(`/workflows/${id}/runs`).expect(200);
      expect(body.nextBefore).toBeNull();
      expect(body.runs.map((r: { status: string }) => r.status)).toEqual([
        'failed',
        'succeeded',
      ]);
      expect(body.runs[0]).toMatchObject({
        branch: 'then',
        startedAt: '2026-12-12T08:00:00.000Z',
        finishedAt: '2026-12-12T08:00:01.000Z',
        error: null,
      });
      expect(body.runs[0].steps).toEqual([
        {
          id: 'notify',
          service: 'github',
          reaction: 'comment',
          status: 'failed',
          startedAt: '2026-12-12T08:00:00.000Z',
          finishedAt: '2026-12-12T08:00:01.000Z',
          error: 'Discord answered 401',
        },
        {
          id: 'log',
          service: 'github',
          reaction: 'comment',
          status: 'skipped',
          startedAt: null,
          finishedAt: null,
          error: null,
        },
      ]);
      expect(JSON.stringify(body)).not.toContain('secret');
    });

    it('pages through every run once, with nextBefore', async () => {
      const { id } = await createFor(alice);
      for (let i = 0; i < 5; i++) {
        runs.addAll({
          workflowId: id,
          status: 'succeeded',
          startedAt: new Date(Date.UTC(2026, 11, 1 + i)),
          finishedAt: null,
        });
      }

      const seen: string[] = [];
      let before: string | null = null;
      let pages = 0;
      do {
        const url: string =
          `/workflows/${id}/runs?limit=2` + (before ? `&before=${before}` : '');
        const { body } = await as(alice).get(url).expect(200);
        seen.push(...body.runs.map((r: { id: string }) => r.id));
        before = body.nextBefore;
        pages++;
      } while (before);

      expect(pages).toBe(3);
      expect(seen).toHaveLength(5);
      expect(new Set(seen).size).toBe(5);
      const starts = runs.rows
        .slice()
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
        .map((r) => r.id);
      expect(seen).toEqual(starts);
    });

    it('defaults to 20 runs per page', async () => {
      const { id } = await createFor(alice);
      for (let i = 0; i < 21; i++) {
        runs.addAll({
          workflowId: id,
          status: 'succeeded',
          startedAt: new Date(Date.UTC(2026, 11, 1, i)),
          finishedAt: null,
        });
      }
      const { body } = await as(alice).get(`/workflows/${id}/runs`).expect(200);
      expect(body.runs).toHaveLength(20);
      expect(body.nextBefore).toBe(body.runs[19].id);
    });

    it("answers 404 on another user's workflow", async () => {
      const { id } = await createFor(bob);
      await as(alice).get(`/workflows/${id}/runs`).expect(404);
    });

    it.each(['limit=0', 'limit=101', 'limit=abc', 'before=not-a-uuid'])(
      'answers 400 on %s',
      async (query) => {
        const { id } = await createFor(alice);
        await as(alice).get(`/workflows/${id}/runs?${query}`).expect(400);
      },
    );
  });
});
