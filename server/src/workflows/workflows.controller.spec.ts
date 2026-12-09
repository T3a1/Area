// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Workflow } from '../database/entities/index.js';
import {
  TEST_USER_HEADER,
  demoDefinition,
  useTestUser,
} from './testing/workflow-fixtures.js';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowsService } from './workflows.service.js';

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

describe('/workflows', () => {
  let app: INestApplication<App>;
  const alice = randomUUID();
  const bob = randomUUID();

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [WorkflowsController],
      providers: [
        WorkflowsService,
        {
          provide: getRepositoryToken(Workflow),
          useValue: new InMemoryWorkflows(),
        },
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
});
