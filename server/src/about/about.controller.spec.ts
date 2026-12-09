import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { NodesModule } from '../nodes/nodes.module.js';
import { EchoReaction } from '../nodes/testing/echo.reaction.js';
import { clientHost } from './about.controller.js';
import { AboutModule } from './about.module.js';

describe('GET /about.json', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [NodesModule.forRoot([EchoReaction]), AboutModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns the catalogue with the client host and server time', async () => {
    const before = Math.floor(Date.now() / 1000);
    const response = await request(app.getHttpServer())
      .get('/about.json')
      .expect(200)
      .expect('Content-Type', /json/);

    const body = response.body as {
      client: { host: string };
      server: { current_time: number; services: { name: string }[] };
    };
    expect(body.client.host).toMatch(/^(127\.0\.0\.1|::1)$/);
    expect(Number.isInteger(body.server.current_time)).toBe(true);
    expect(body.server.current_time).toBeGreaterThanOrEqual(before);
    expect(body.server.services.map((s) => s.name)).toEqual(['test']);
  });
});

describe('clientHost', () => {
  it('strips the IPv4-mapped IPv6 prefix', () => {
    expect(clientHost('::ffff:192.168.1.4')).toBe('192.168.1.4');
  });

  it('keeps plain IPv4 and IPv6 addresses', () => {
    expect(clientHost('10.0.0.1')).toBe('10.0.0.1');
    expect(clientHost('::1')).toBe('::1');
  });

  it('returns an empty host when the address is unknown', () => {
    expect(clientHost(undefined)).toBe('');
  });
});
