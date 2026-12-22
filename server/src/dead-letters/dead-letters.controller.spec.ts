import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  TEST_USER_HEADER,
  useTestUser,
} from '../workflows/testing/workflow-fixtures.js';
import { DeadLettersModule } from './dead-letters.module.js';

const USER = '0193e5a0-0000-7000-8000-000000000001';
const EVENT = '0193e5a0-0000-7000-8000-000000000002';

describe('DeadLettersController (contract only, F23)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [DeadLettersModule],
    }).compile();
    app = module.createNestApplication();
    useTestUser(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('answers 401 without a user', async () => {
    await request(app.getHttpServer()).get('/dead-letters').expect(401);
    await request(app.getHttpServer())
      .post(`/dead-letters/${EVENT}/replay`)
      .expect(401);
  });

  it('answers 501 to list and replay', async () => {
    await request(app.getHttpServer())
      .get(`/dead-letters?workflowId=${EVENT}&limit=10`)
      .set(TEST_USER_HEADER, USER)
      .expect(501);
    await request(app.getHttpServer())
      .post(`/dead-letters/${EVENT}/replay`)
      .set(TEST_USER_HEADER, USER)
      .expect(501);
  });

  it('still validates its input', async () => {
    await request(app.getHttpServer())
      .get('/dead-letters?limit=0')
      .set(TEST_USER_HEADER, USER)
      .expect(400);
    await request(app.getHttpServer())
      .post('/dead-letters/not-a-uuid/replay')
      .set(TEST_USER_HEADER, USER)
      .expect(400);
  });
});
