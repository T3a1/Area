import { Injectable, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ObjectSchema } from '../nodes/node-schema.js';
import type {
  ActionNode,
  AreaNode,
  PollResult,
  ReactionNode,
  ServiceInfo,
} from '../nodes/node.types.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { EchoReaction } from '../nodes/testing/echo.reaction.js';
import { AboutService } from './about.service.js';

const EMPTY: ObjectSchema = { type: 'object', properties: {} };

const CLOCK: ServiceInfo = {
  name: 'clock',
  displayName: 'Clock',
  icon: 'timer.png',
  color: '#111111',
};

@Injectable()
class TickAction implements ActionNode {
  readonly kind = 'action';
  readonly service = 'clock';
  readonly serviceInfo = CLOCK;
  readonly name = 'tick';
  readonly displayName = 'Tick';
  readonly description = 'Fires on every poll.';
  readonly params = EMPTY;
  readonly output = EMPTY;
  poll(): Promise<PollResult> {
    return Promise.resolve({ events: [], cursor: null });
  }
}

@Injectable()
class PingReaction implements ReactionNode {
  readonly kind = 'reaction';
  readonly service = 'clock';
  readonly serviceInfo = CLOCK;
  readonly name = 'ping';
  readonly displayName = 'Ping';
  readonly description = 'Answers pong.';
  readonly params = EMPTY;
  readonly output = EMPTY;
  execute(): Promise<Record<string, unknown>> {
    return Promise.resolve({});
  }
}

async function aboutWith(nodes: Type<AreaNode>[]): Promise<AboutService> {
  const module = await Test.createTestingModule({
    imports: [NodesModule.forRoot(nodes)],
    providers: [AboutService],
  }).compile();
  await module.init();
  return module.get(AboutService);
}

const NOW = new Date('2026-12-09T10:00:00.500Z');

describe('AboutService', () => {
  it('follows the format of the subject, with display fields added', async () => {
    const about = await aboutWith([TickAction, PingReaction]);

    expect(about.build('10.0.0.1', NOW)).toEqual({
      client: { host: '10.0.0.1' },
      server: {
        current_time: 1796810400,
        services: [
          {
            name: 'clock',
            display_name: 'Clock',
            icon_url: '/static/services/timer.png',
            color: '#111111',
            actions: [
              {
                name: 'tick',
                display_name: 'Tick',
                description: 'Fires on every poll.',
              },
            ],
            reactions: [
              {
                name: 'ping',
                display_name: 'Ping',
                description: 'Answers pong.',
              },
            ],
          },
        ],
      },
    });
  });

  it('falls back to the ids and the default icon when nothing is declared', async () => {
    const about = await aboutWith([EchoReaction]);

    expect(about.build('h', NOW).server.services).toEqual([
      {
        name: 'test',
        display_name: 'test',
        icon_url: '/static/services/default.png',
        actions: [],
        reactions: [
          {
            name: 'echo',
            display_name: 'Echo',
            description: 'Returns the given text.',
          },
        ],
      },
    ]);
  });

  it('lists every logo it can point to, the default one included', async () => {
    const about = await aboutWith([TickAction, PingReaction, EchoReaction]);

    expect(about.icons()).toEqual(['timer.png', 'default.png']);
  });

  it('stops the server when a declared logo is missing', async () => {
    @Injectable()
    class NoLogo extends PingReaction {
      readonly serviceInfo = { ...CLOCK, icon: 'missing.png' };
    }

    await expect(aboutWith([NoLogo])).rejects.toThrow('missing.png');
  });

  it('lists no service when the registry is empty', async () => {
    const about = await aboutWith([]);

    expect(about.build('::1', NOW).server.services).toEqual([]);
  });

  it('shows a node added to the registry with no other change', async () => {
    const before = await aboutWith([TickAction]);
    const after = await aboutWith([TickAction, EchoReaction]);

    const names = (s: AboutService) =>
      s.build('h', NOW).server.services.map((x) => x.name);
    expect(names(before)).toEqual(['clock']);
    expect(names(after)).toEqual(['clock', 'test']);
  });
});
