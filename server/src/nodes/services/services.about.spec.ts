import { Global, Module, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AboutModule } from '../../about/about.module.js';
import type { AboutDto } from '../../about/about.types.js';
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
  let about: AboutDto;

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
    about = response.body as AboutDto;
  });

  afterAll(async () => {
    await app.close();
  });

  function service(name: string) {
    return about.server.services.find((entry) => entry.name === name);
  }

  it('lists the GitHub Action "new_issue" and REAction "comment"', () => {
    const github = service('github');

    expect(github?.actions.map((a) => a.name)).toContain('new_issue');
    expect(github?.reactions.map((r) => r.name)).toContain('comment');
    for (const node of [...github!.actions, ...github!.reactions]) {
      expect(node.description).not.toBe('');
    }
  });

  it('lists the REActions Gmail "send" and Discord "post_message"', () => {
    expect(service('gmail')?.reactions.map((r) => r.name)).toContain('send');
    expect(service('discord')?.reactions.map((r) => r.name)).toContain(
      'post_message',
    );
  });

  it('lists the Google Calendar nodes with their parameters and output', () => {
    const calendar = service('google_calendar');
    const action = calendar?.actions.find((a) => a.name === 'event_starting');
    const reaction = calendar?.reactions.find((r) => r.name === 'create_event');

    expect(action?.params.properties).toHaveProperty('minutes_before');
    expect(action?.output.properties).toHaveProperty('title');
    expect(reaction?.params.required).toEqual(['title', 'start']);
    expect(reaction?.output.properties).toHaveProperty('url');
  });

  it('lists the Timer Action "every"', () => {
    const timer = service('timer');

    expect(timer?.actions.map((a) => a.name)).toContain('every');
  });

  it('gives every service a name, a logo and a color', () => {
    expect(
      about.server.services.map(({ name, display_name, icon_url, color }) => ({
        name,
        display_name,
        icon_url,
        color,
      })),
    ).toEqual(
      expect.arrayContaining([
        {
          name: 'github',
          display_name: 'GitHub',
          icon_url: '/static/services/github.png',
          color: '#181717',
        },
        {
          name: 'gmail',
          display_name: 'Gmail',
          icon_url: '/static/services/gmail.png',
          color: '#EA4335',
        },
        {
          name: 'google_calendar',
          display_name: 'Google Calendar',
          icon_url: '/static/services/google_calendar.png',
          color: '#4285F4',
        },
        {
          name: 'discord',
          display_name: 'Discord',
          icon_url: '/static/services/discord.png',
          color: '#5865F2',
        },
        {
          name: 'timer',
          display_name: 'Clock',
          icon_url: '/static/services/timer.png',
          color: '#111111',
        },
      ]),
    );
  });

  it('has every node of nodes.list.ts declare its display name and service info', () => {
    const nodes = NODE_CLASSES.map((type) => app.get(type));
    const missing = nodes
      .filter((node) => !node.displayName || !node.serviceInfo)
      .map((node) => `${node.service}.${node.name}`);

    expect(missing).toEqual([]);
  });

  it('serves every icon_url as a PNG', async () => {
    const PNG_SIGNATURE = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    for (const { icon_url } of about.server.services) {
      const response = await request(app.getHttpServer())
        .get(icon_url)
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200)
        .expect('Content-Type', 'image/png');
      const body = response.body as Buffer;
      expect(body.subarray(0, 8)).toEqual(PNG_SIGNATURE);
    }
  });

  it('serves no file that is not a declared logo', async () => {
    const server = app.getHttpServer();
    await request(server).get('/static/services/unknown.png').expect(404);
    await request(server)
      .get('/static/services/..%2F..%2Fpackage.json')
      .expect(404);
  });
});
