import { Injectable, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ObjectSchema } from '../nodes/node-schema.js';
import type {
  ActionNode,
  AreaNode,
  PollResult,
  ReactionNode,
} from '../nodes/node.types.js';
import { NodesModule } from '../nodes/nodes.module.js';
import { EchoReaction } from '../nodes/testing/echo.reaction.js';
import { AboutService } from './about.service.js';

const EMPTY: ObjectSchema = { type: 'object', properties: {} };

@Injectable()
class TickAction implements ActionNode {
  readonly kind = 'action';
  readonly service = 'clock';
  readonly name = 'tick';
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
  readonly name = 'ping';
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
  return module.get(AboutService);
}

const NOW = new Date('2026-12-09T10:00:00.500Z');

describe('AboutService', () => {
  it('follows the format of the subject', async () => {
    const about = await aboutWith([TickAction, PingReaction, EchoReaction]);

    expect(about.build('10.0.0.1', NOW)).toEqual({
      client: { host: '10.0.0.1' },
      server: {
        current_time: 1796810400,
        services: [
          {
            name: 'clock',
            actions: [{ name: 'tick', description: 'Fires on every poll.' }],
            reactions: [{ name: 'ping', description: 'Answers pong.' }],
          },
          {
            name: 'test',
            actions: [],
            reactions: [
              { name: 'echo', description: 'Returns the given text.' },
            ],
          },
        ],
      },
    });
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
