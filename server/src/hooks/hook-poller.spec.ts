// `then` is the ADR-0008 field name (an array), not a promise method.
/* oxlint-disable unicorn/no-thenable */
import { Logger } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { Event, Workflow, type Hook } from '../database/entities/index.js';
import type { WorkflowEngine } from '../engine/workflow-engine.service.js';
import type { NodeRegistry } from '../nodes/node-registry.service.js';
import type { ActionNode, PollResult } from '../nodes/node.types.js';
import { storedCursor } from './hook-cursor.js';
import { HookPoller } from './hook-poller.js';

const TRIGGER = {
  id: 'trigger',
  service: 'test',
  action: 'tick',
  params: { every: 1 },
};

const WORKFLOW = {
  id: 'wf-1',
  userId: 'user-1',
  definition: { version: 1, trigger: TRIGGER, condition: null, then: [] },
} as unknown as Workflow;

function hook(cursor: Hook['cursor'] = null): Hook {
  return { id: 'hook-1', workflowId: 'wf-1', cursor } as Hook;
}

describe('HookPoller', () => {
  let actionPoll: ReturnType<typeof vi.fn>;
  let getAction: ReturnType<typeof vi.fn>;
  let run: ReturnType<typeof vi.fn>;
  let query: ReturnType<typeof vi.fn>;
  let pending: Partial<Event>[];
  let updates: [string, Record<string, unknown>][];
  let poller: HookPoller;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    actionPoll = vi
      .fn()
      .mockResolvedValue({ events: [], cursor: { n: 1 } } as PollResult);
    getAction = vi
      .fn()
      .mockReturnValue({ poll: actionPoll } as unknown as ActionNode);
    run = vi.fn().mockResolvedValue({});
    query = vi.fn().mockResolvedValue([]);
    pending = [];
    updates = [];
    const repositories = new Map<unknown, unknown>([
      [Workflow, { findOneBy: vi.fn().mockResolvedValue(WORKFLOW) }],
      [
        Event,
        {
          find: vi.fn(() => Promise.resolve(pending)),
          update: vi.fn((id: string, values: Record<string, unknown>) => {
            updates.push([id, values]);
            return Promise.resolve();
          }),
        },
      ],
    ]);
    const db = {
      getRepository: (entity: unknown) => repositories.get(entity),
      transaction: (work: (manager: unknown) => Promise<void>) =>
        work({ query }),
    } as unknown as DataSource;
    poller = new HookPoller(
      db,
      { getAction } as unknown as NodeRegistry,
      { run } as unknown as WorkflowEngine,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('polls the first time from a null cursor, as the workflow owner', async () => {
    await poller.poll(hook());

    expect(getAction).toHaveBeenCalledWith('test', 'tick');
    expect(actionPoll).toHaveBeenCalledWith({ every: 1 }, null, {
      userId: 'user-1',
    });
  });

  it('polls from the stored state of the same trigger', async () => {
    await poller.poll(hook({ ...storedCursor(TRIGGER, { n: 7 }) }));

    expect(actionPoll).toHaveBeenCalledWith(
      { every: 1 },
      { n: 7 },
      {
        userId: 'user-1',
      },
    );
  });

  it('starts again from null when the trigger changed', async () => {
    const old = storedCursor({ ...TRIGGER, params: { every: 5 } }, { n: 7 });

    await poller.poll(hook({ ...old }));

    expect(actionPoll).toHaveBeenCalledWith({ every: 1 }, null, {
      userId: 'user-1',
    });
  });

  it('stores the events, then the new cursor, in one transaction', async () => {
    actionPoll.mockResolvedValue({
      events: [
        { externalId: 'a', payload: { n: 1 } },
        { externalId: 'b', payload: { n: 2 } },
      ],
      cursor: { n: 2 },
    });

    await poller.poll(hook());

    expect(query.mock.calls.map(([, params]) => params)).toEqual([
      ['hook-1', 'a', '{"n":1}'],
      ['hook-1', 'b', '{"n":2}'],
      ['hook-1', JSON.stringify(storedCursor(TRIGGER, { n: 2 }))],
    ]);
    expect(query.mock.calls[0][0]).toMatch(/ON CONFLICT ON CONSTRAINT/);
  });

  it('fails when the trigger Action is unknown', async () => {
    getAction.mockReturnValue(undefined);

    await expect(poller.poll(hook())).rejects.toThrow(
      'Unknown action test.tick',
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('starts one run per pending event and marks it done', async () => {
    pending = [
      { id: 'e1', payload: { n: 1 } },
      { id: 'e2', payload: { n: 2 } },
    ];

    await poller.poll(hook());

    expect(run.mock.calls).toEqual([
      ['wf-1', { eventId: 'e1', payload: { n: 1 } }],
      ['wf-1', { eventId: 'e2', payload: { n: 2 } }],
    ]);
    expect(updates.map(([id, v]) => [id, v.status])).toEqual([
      ['e1', 'processing'],
      ['e1', 'done'],
      ['e2', 'processing'],
      ['e2', 'done'],
    ]);
  });

  it('marks an event failed when the engine throws, and goes on', async () => {
    pending = [
      { id: 'e1', payload: {} },
      { id: 'e2', payload: {} },
    ];
    run.mockRejectedValueOnce(new Error('workflow gone'));

    await poller.poll(hook());

    expect(updates).toContainEqual([
      'e1',
      { status: 'failed', lastError: 'workflow gone' },
    ]);
    expect(updates).toContainEqual(['e2', { status: 'done', lastError: null }]);
  });
});
