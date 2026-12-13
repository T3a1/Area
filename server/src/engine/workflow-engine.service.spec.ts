// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Repository } from 'typeorm';
import type { Run, Workflow } from '../database/entities/index.js';
import { NodeRegistry } from '../nodes/node-registry.service.js';
import type { ObjectSchema } from '../nodes/node-schema.js';
import {
  ReconnectRequiredError,
  type NodeContext,
  type ReactionNode,
} from '../nodes/node.types.js';
import type { StepRecord } from './run-step.js';
import { WorkflowEngine } from './workflow-engine.service.js';

const OBJECT: ObjectSchema = { type: 'object', properties: {} };

interface Call {
  step: string;
  params: Record<string, unknown>;
  context: NodeContext;
}

/** Test REAction: logs its call, then returns or throws what it is told. */
class ScriptedReaction implements ReactionNode {
  readonly kind = 'reaction';
  readonly service = 'test';
  readonly description = 'Test reaction.';
  readonly params = OBJECT;
  readonly output = OBJECT;

  constructor(
    readonly name: string,
    private readonly calls: Call[],
    private readonly behaviour: (
      params: Record<string, unknown>,
    ) => Promise<Record<string, unknown>>,
  ) {}

  execute(
    params: Record<string, unknown>,
    context: NodeContext,
  ): Promise<Record<string, unknown>> {
    this.calls.push({ step: String(params.step), params, context });
    return this.behaviour(params);
  }
}

/** In-memory repository: only what the engine uses. */
class FakeRepository<T extends { id: string }> {
  readonly rows = new Map<string, T>();
  /** A copy of the row at every `save`, to check progress. */
  readonly saves: T[] = [];

  create(input: Partial<T>): T {
    return { ...input } as T;
  }

  save(row: T): Promise<T> {
    if (!row.id) row.id = randomUUID();
    this.rows.set(row.id, row);
    this.saves.push(structuredClone(row));
    return Promise.resolve(row);
  }

  findOneBy(where: { id: string }): Promise<T | null> {
    return Promise.resolve(this.rows.get(where.id) ?? null);
  }
}

interface TestStep {
  id: string;
  service: string;
  reaction: string;
  params: Record<string, unknown>;
}

function step(
  id: string,
  reaction = 'ok',
  params: Record<string, unknown> = {},
): TestStep {
  return { id, service: 'test', reaction, params: { step: id, ...params } };
}

describe('WorkflowEngine', () => {
  let calls: Call[];
  let workflows: FakeRepository<Workflow>;
  let runs: FakeRepository<Run>;
  let engine: WorkflowEngine;

  beforeEach(() => {
    calls = [];
    workflows = new FakeRepository<Workflow>();
    runs = new FakeRepository<Run>();
    const registry = new NodeRegistry([
      new ScriptedReaction('ok', calls, (params) =>
        Promise.resolve({ done: params.step }),
      ),
      new ScriptedReaction('fail', calls, () =>
        Promise.reject(new Error('service unavailable')),
      ),
      new ScriptedReaction('expired', calls, () =>
        Promise.reject(new ReconnectRequiredError('github')),
      ),
      new ScriptedReaction('fail_raw', calls, () =>
        // A node that throws something other than an Error.
        // oxlint-disable-next-line prefer-promise-reject-errors
        Promise.reject('timeout'),
      ),
    ]);
    engine = new WorkflowEngine(
      workflows as unknown as Repository<Workflow>,
      runs as unknown as Repository<Run>,
      registry,
    );
  });

  async function saveWorkflow(
    then: TestStep[],
    options: { condition?: unknown; else?: TestStep[] } = {},
  ): Promise<Workflow> {
    return workflows.save({
      id: randomUUID(),
      userId: 'user-1',
      name: 'test',
      enabled: true,
      definition: {
        version: 1,
        trigger: {
          id: 'trigger',
          service: 'test',
          action: 'tick',
          params: {},
        },
        condition: options.condition ?? null,
        then,
        else: options.else ?? [],
      },
    } as unknown as Workflow);
  }

  const stepsOf = (run: Run) => run.steps as StepRecord[];

  it('runs the reactions in order with the owner as context', async () => {
    const workflow = await saveWorkflow([step('a'), step('b'), step('c')]);

    await engine.run(workflow.id, { payload: { title: 'x' } });

    expect(calls.map((c) => c.step)).toEqual(['a', 'b', 'c']);
    for (const call of calls) {
      expect(call.context).toEqual({ userId: 'user-1' });
    }
  });

  it('records a succeeded run with one entry per step', async () => {
    const workflow = await saveWorkflow([step('a'), step('b')]);
    const eventId = randomUUID();
    const before = Date.now();

    const run = await engine.run(workflow.id, { eventId, payload: {} });

    expect(run).toMatchObject({
      workflowId: workflow.id,
      eventId,
      status: 'succeeded',
      branch: 'then',
      error: null,
      needsReconnect: null,
    });
    expect(run.finishedAt).toBeInstanceOf(Date);
    expect(stepsOf(run)).toEqual([
      expect.objectContaining({
        id: 'a',
        service: 'test',
        reaction: 'ok',
        status: 'succeeded',
        output: { done: 'a' },
      }),
      expect.objectContaining({ id: 'b', status: 'succeeded' }),
    ]);
    for (const record of stepsOf(run)) {
      const start = Date.parse(record.startedAt ?? '');
      const end = Date.parse(record.finishedAt ?? '');
      expect(start).toBeGreaterThanOrEqual(before - 1);
      expect(end).toBeGreaterThanOrEqual(start);
    }
    expect(runs.rows.get(run.id)).toBe(run);
  });

  it('stores the run before the first step and after each one', async () => {
    const workflow = await saveWorkflow([step('a'), step('b')]);

    await engine.run(workflow.id, { payload: {} });

    expect(runs.saves.map((r) => [r.status, stepsOf(r).length])).toEqual([
      ['running', 0],
      ['running', 1],
      ['running', 2],
      ['succeeded', 2],
    ]);
  });

  it('stops at a failing step and skips the rest', async () => {
    const workflow = await saveWorkflow([
      step('a'),
      step('b', 'fail'),
      step('c'),
      step('d'),
    ]);

    const run = await engine.run(workflow.id, { payload: {} });

    expect(calls.map((c) => c.step)).toEqual(['a', 'b']);
    expect(run.status).toBe('failed');
    expect(run.error).toBe('Step b failed: service unavailable');
    expect(run.finishedAt).toBeInstanceOf(Date);
    expect(stepsOf(run).map((s) => [s.id, s.status])).toEqual([
      ['a', 'succeeded'],
      ['b', 'failed'],
      ['c', 'skipped'],
      ['d', 'skipped'],
    ]);
    const failed = stepsOf(run)[1];
    expect(failed.error).toBe('service unavailable');
    expect(failed.output).toBeUndefined();
    expect(failed.startedAt).not.toBeNull();
    expect(failed.finishedAt).not.toBeNull();
    expect(stepsOf(run)[2]).toEqual({
      id: 'c',
      service: 'test',
      reaction: 'ok',
      status: 'skipped',
      startedAt: null,
      finishedAt: null,
    });
  });

  it('records the service to reconnect when a step fails on its connection', async () => {
    const workflow = await saveWorkflow([step('a'), step('b', 'expired')]);

    const run = await engine.run(workflow.id, { payload: {} });

    expect(run.status).toBe('failed');
    expect(run.needsReconnect).toBe('github');
    expect(run.error).toBe(
      'Step b failed: The connection to github is missing or expired',
    );
    expect(stepsOf(run)[1]).toMatchObject({
      status: 'failed',
      needsReconnect: 'github',
    });
  });

  it('needs no reconnect when a step fails for another reason', async () => {
    const workflow = await saveWorkflow([step('a', 'fail')]);

    const run = await engine.run(workflow.id, { payload: {} });

    expect(run.status).toBe('failed');
    expect(run.needsReconnect).toBeNull();
    expect(stepsOf(run)[0].needsReconnect).toBeUndefined();
  });

  it('records a thrown value that is not an Error', async () => {
    const workflow = await saveWorkflow([step('a', 'fail_raw')]);

    const run = await engine.run(workflow.id, { payload: {} });

    expect(run.status).toBe('failed');
    expect(stepsOf(run)[0].error).toBe('timeout');
  });

  it('fails a step whose reaction is no longer in the registry', async () => {
    const workflow = await saveWorkflow([step('a', 'removed'), step('b')]);

    const run = await engine.run(workflow.id, { payload: {} });

    expect(calls).toEqual([]);
    expect(run.status).toBe('failed');
    expect(stepsOf(run)[0].error).toBe('Unknown reaction test.removed');
    expect(stepsOf(run)[1].status).toBe('skipped');
  });

  it('reads the definition when the run starts', async () => {
    const workflow = await saveWorkflow([step('a')]);
    (workflow.definition as { then: unknown[] }).then = [step('z')];

    await engine.run(workflow.id, { payload: {} });

    expect(calls.map((c) => c.step)).toEqual(['z']);
  });

  it('rejects an unknown workflow without creating a run', async () => {
    await expect(
      engine.run(randomUUID(), { payload: {} }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(runs.rows.size).toBe(0);
  });

  describe('condition', () => {
    const critical = {
      any: [
        {
          left: '{{ trigger.title }}',
          operator: 'contains',
          right: 'critical',
        },
        {
          left: '{{ trigger.labels }}',
          operator: 'contains',
          right: 'critical',
        },
      ],
    };

    it('runs the then branch when the condition holds', async () => {
      const workflow = await saveWorkflow([step('a'), step('b')], {
        condition: critical,
        else: [step('z')],
      });

      const run = await engine.run(workflow.id, {
        payload: { title: 'Crash', labels: ['critical'] },
      });

      expect(calls.map((c) => c.step)).toEqual(['a', 'b']);
      expect(run).toMatchObject({ status: 'succeeded', branch: 'then' });
    });

    it('runs the else branch when the condition is false', async () => {
      const workflow = await saveWorkflow([step('a')], {
        condition: critical,
        else: [step('y'), step('z')],
      });

      const run = await engine.run(workflow.id, {
        payload: { title: 'Typo', labels: ['docs'] },
      });

      expect(calls.map((c) => c.step)).toEqual(['y', 'z']);
      expect(run).toMatchObject({ status: 'succeeded', branch: 'else' });
      expect(stepsOf(run).map((s) => s.id)).toEqual(['y', 'z']);
    });

    it('calls no reaction when the condition is false and else is empty', async () => {
      const workflow = await saveWorkflow([step('a')], {
        condition: { left: '{{ trigger.count }}', operator: 'gt', right: 10 },
      });

      const run = await engine.run(workflow.id, { payload: { count: 3 } });

      expect(calls).toEqual([]);
      expect(run).toMatchObject({
        status: 'succeeded',
        branch: 'else',
        steps: [],
        error: null,
      });
      expect(run.finishedAt).toBeInstanceOf(Date);
    });

    it('takes else when the condition reads a missing field', async () => {
      const workflow = await saveWorkflow([step('a')], {
        condition: {
          left: '{{ trigger.labels }}',
          operator: 'contains',
          right: 'x',
        },
      });

      const run = await engine.run(workflow.id, { payload: {} });

      expect(calls).toEqual([]);
      expect(run).toMatchObject({ status: 'succeeded', branch: 'else' });
    });
  });

  describe('key paths', () => {
    it('passes trigger values and earlier outputs to reactions', async () => {
      const workflow = await saveWorkflow([
        step('alert', 'ok', {
          content: 'Bug #{{ trigger.number }}: {{ trigger.title }}',
          issue: '{{ trigger.number }}',
          labels: ['{{ trigger.labels.0 }}'],
        }),
        step('ack', 'ok', { body: 'After {{ alert.done }}' }),
      ]);

      await engine.run(workflow.id, {
        payload: { number: 7, title: 'Crash', labels: ['bug'] },
      });

      expect(calls.map((c) => c.params)).toEqual([
        {
          step: 'alert',
          content: 'Bug #7: Crash',
          issue: 7,
          labels: ['bug'],
        },
        { step: 'ack', body: 'After alert' },
      ]);
    });

    it('fails the step whose key path reads nothing', async () => {
      const workflow = await saveWorkflow([
        step('a'),
        step('b', 'ok', { content: '{{ trigger.missing }}' }),
        step('c'),
      ]);

      const run = await engine.run(workflow.id, { payload: {} });

      expect(calls.map((c) => c.step)).toEqual(['a']);
      expect(run.status).toBe('failed');
      expect(run.error).toBe(
        'Step b failed: Key path {{ trigger.missing }} resolves to nothing',
      );
      expect(stepsOf(run).map((s) => [s.id, s.status])).toEqual([
        ['a', 'succeeded'],
        ['b', 'failed'],
        ['c', 'skipped'],
      ]);
    });
  });
});
