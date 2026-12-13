import { NodeRegistry } from './node-registry.service.js';
import type { ActionNode, AreaNode, ServiceInfo } from './node.types.js';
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

const TEST_INFO: ServiceInfo = {
  name: 'test',
  displayName: 'Test',
  icon: 'test.png',
  color: '#123456',
};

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
  describe('display info', () => {
    it('gives the service info its nodes declare', () => {
      const registry = new NodeRegistry([
        action({ serviceInfo: TEST_INFO }),
        action({ name: 'tock', serviceInfo: { ...TEST_INFO } }),
        new EchoReaction(),
      ]);

      expect(registry.serviceInfo('test')).toEqual(TEST_INFO);
      expect(registry.serviceInfo('other')).toBeUndefined();
    });

    it('refuses an empty display name', () => {
      expect(() => new NodeRegistry([action({ displayName: ' ' })])).toThrow(
        'displayName must not be empty',
      );
      const info = { ...TEST_INFO, displayName: '' };
      expect(() => new NodeRegistry([action({ serviceInfo: info })])).toThrow(
        'serviceInfo.displayName must not be empty',
      );
    });

    it('refuses service info for another service', () => {
      const info = { ...TEST_INFO, name: 'github' };
      expect(() => new NodeRegistry([action({ serviceInfo: info })])).toThrow(
        'differs from service',
      );
    });

    it('refuses an icon that is not a plain PNG file name', () => {
      for (const icon of ['../secret.png', 'logo.svg', 'a/b.png']) {
        const info = { ...TEST_INFO, icon };
        expect(() => new NodeRegistry([action({ serviceInfo: info })])).toThrow(
          'serviceInfo.icon',
        );
      }
    });

    it('refuses a color that is not #rrggbb', () => {
      const info = { ...TEST_INFO, color: 'red' };
      expect(() => new NodeRegistry([action({ serviceInfo: info })])).toThrow(
        'serviceInfo.color',
      );
    });

    it('refuses two nodes of a service that disagree on its info', () => {
      const other = { ...TEST_INFO, displayName: 'Testing' };
      expect(
        () =>
          new NodeRegistry([
            action({ serviceInfo: TEST_INFO }),
            action({ name: 'tock', serviceInfo: other }),
          ]),
      ).toThrow('differs from another node of "test"');
    });
  });
});
