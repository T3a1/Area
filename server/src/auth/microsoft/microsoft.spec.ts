import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { MicrosoftController } from './microsoft.controller.js';

describe('MicrosoftController (contract only, F23)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [MicrosoftController],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('answers 501 on every route', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/auth/microsoft?redirect_uri=area://auth/microsoft&state=s')
      .expect(501);
    await request(server)
      .get('/auth/microsoft/callback?code=c&state=s')
      .expect(501);
    await request(server)
      .post('/auth/microsoft/session')
      .send({ code: 'c', codeVerifier: 'v'.repeat(43) })
      .expect(501);
  });
});
