import { NodeRegistry } from './node-registry.service.js';
import type { ActionNode, AreaNode } from './node.types.js';
import { EchoReaction } from './testing/echo.reaction.js';

function action(overrides: Partial<ActionNode> = {}): ActionNode {
  return {
    kind: 'action',
    service: 'test',
    name: 'tick',
    description: 'Fires on every poll.',
    params: { type: 'object', properties: {} },
    output: { type: 'object', properties: { at: { type: 'string' } } },
    poll: () => Promise.resolve({ events: [], cursor: null }),
    ...overrides,
  };
}

describe('NodeRegistry', () => {
  it('looks nodes up by kind, service and name', () => {
    const echo = new EchoReaction();
    const tick = action();
    const registry = new NodeRegistry([echo, tick]);

    expect(registry.getReaction('test', 'echo')).toBe(echo);
    expect(registry.getAction('test', 'tick')).toBe(tick);
    expect(registry.getAction('test', 'echo')).toBeUndefined();
    expect(registry.getReaction('other', 'echo')).toBeUndefined();
    expect(registry.list()).toEqual([echo, tick]);
    expect(registry.services()).toEqual(['test']);
  });

  it('allows an action and a reaction with the same name', () => {
    expect(
      () => new NodeRegistry([action({ name: 'echo' }), new EchoReaction()]),
    ).not.toThrow();
  });

  it('refuses a node registered twice', () => {
    expect(
      () => new NodeRegistry([new EchoReaction(), new EchoReaction()]),
    ).toThrow('registered twice');
  });

  it('refuses invalid service or node ids', () => {
    expect(() => new NodeRegistry([action({ service: 'GitHub' })])).toThrow(
      'service and name',
    );
    expect(() => new NodeRegistry([action({ name: 'issue-opened' })])).toThrow(
      'service and name',
    );
  });

  it('refuses a schema outside the ADR-0011 subset', () => {
    const bad = action({
      params: {
        type: 'object',
        properties: { repo: { type: 'string', oneOf: [] } as never },
      },
    });
    expect(() => new NodeRegistry([bad])).toThrow('params.repo');
  });

  it('refuses a root schema that is not an object', () => {
    const bad = action({ output: { type: 'string' } as never });
    expect(() => new NodeRegistry([bad])).toThrow(
      'root schema must be of type object',
    );
  });

  it('refuses an unknown kind', () => {
    const bad = { ...action(), kind: 'filter' } as unknown as AreaNode;
    expect(() => new NodeRegistry([bad])).toThrow('kind must be');
  });

  it('validates params with workflow paths', () => {
    const registry = new NodeRegistry([new EchoReaction()]);
    const echo = registry.getReaction('test', 'echo')!;

    expect(registry.validateParams(echo, { text: 'hi', times: 2 })).toEqual([]);
    expect(
      registry.validateParams(echo, { times: 'two' }, 'then.1.params'),
    ).toEqual([
      { path: 'then.1.params.text', message: 'is required' },
      { path: 'then.1.params.times', message: 'expected integer' },
    ]);
  });
});
