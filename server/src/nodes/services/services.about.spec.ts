import { Global, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AboutModule } from '../../about/about.module.js';
import type { About } from '../../about/about.types.js';
import { SubscriptionsService } from '../../oauth/subscriptions.service.js';
import { NODE_CLASSES } from '../nodes.list.js';
import { NodesModule } from '../nodes.module.js';
import { SERVICE_PROVIDERS } from './service-providers.js';

@Global()
@Module({
  providers: [{ provide: SubscriptionsService, useValue: {} }],
  exports: [SubscriptionsService],
})
class FakeOauthModule {}

describe('about.json of the registered services', () => {
  let app: INestApplication;
  let about: About;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        NodesModule.forRoot(NODE_CLASSES, {
          imports: [FakeOauthModule],
          providers: SERVICE_PROVIDERS,
        }),
        AboutModule,
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    const response = await request(app.getHttpServer())
      .get('/about.json')
      .expect(200);
    about = response.body as About;
  });

  afterAll(async () => {
    await app.close();
  });

  function service(name: string) {
    return about.server.services.find((entry) => entry.name === name);
  }

  it('lists the GitHub Action "new_issue" and REAction "comment"', () => {
    const github = service('github');

    expect(github?.actions.map((a) => a.name)).toEqual(['new_issue']);
    expect(github?.reactions.map((r) => r.name)).toEqual(['comment']);
    expect(github?.actions[0].description).not.toBe('');
    expect(github?.reactions[0].description).not.toBe('');
  });

  it('lists the REActions Gmail "send" and Discord "post_message"', () => {
    expect(service('gmail')?.reactions.map((r) => r.name)).toEqual(['send']);
    expect(service('discord')?.reactions.map((r) => r.name)).toEqual([
      'post_message',
    ]);
  });

  it('lists the Timer Action "every"', () => {
    const timer = service('timer');

    expect(timer?.actions.map((a) => a.name)).toEqual(['every']);
    expect(timer?.reactions).toEqual([]);
  });
});
