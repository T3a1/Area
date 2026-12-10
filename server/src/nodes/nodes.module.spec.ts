import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SubscriptionsService } from '../oauth/subscriptions.service.js';
import { NodeRegistry } from './node-registry.service.js';
import { NODE_CLASSES } from './nodes.list.js';
import { NodesModule } from './nodes.module.js';
import { SERVICE_PROVIDERS } from './services/service-providers.js';
import { EchoReaction } from './testing/echo.reaction.js';

@Global()
@Module({
  providers: [{ provide: SubscriptionsService, useValue: {} }],
  exports: [SubscriptionsService],
})
class FakeOauthModule {}

describe('NodesModule', () => {
  it('starts with the nodes of nodes.list.ts', async () => {
    const module = await Test.createTestingModule({
      imports: [
        NodesModule.forRoot(NODE_CLASSES, {
          imports: [FakeOauthModule],
          providers: SERVICE_PROVIDERS,
        }),
      ],
    }).compile();

    expect(module.get(NodeRegistry)).toBeInstanceOf(NodeRegistry);
  });

  it('registers a node given only its class, with no other change', async () => {
    const module = await Test.createTestingModule({
      imports: [NodesModule.forRoot([EchoReaction])],
    }).compile();

    const echo = module.get(NodeRegistry).getReaction('test', 'echo');
    expect(echo).toBeInstanceOf(EchoReaction);
    await expect(
      echo!.execute({ text: 'ab', times: 2 }, { userId: 'u1' }),
    ).resolves.toEqual({
      text: 'abab',
    });
  });

  it('fails at start-up when a node is invalid', async () => {
    class BrokenReaction extends EchoReaction {
      override readonly name = 'Broken';
    }
    await expect(
      Test.createTestingModule({
        imports: [NodesModule.forRoot([BrokenReaction])],
      }).compile(),
    ).rejects.toThrow('service and name');
  });
});
