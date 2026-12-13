import {
  Controller,
  Get,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AccountStore } from './account-store.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { CurrentUser, type AuthenticatedUser } from './current-user.js';
import { Mailer } from './mailer.js';
import { MeController } from './me.controller.js';
import { Public } from './public.js';
import { FakeMailer, FakeStore, PASSWORD } from './testing.js';

@Controller()
class ProbeController {
  @Get('private')
  secret(@CurrentUser() user: AuthenticatedUser) {
    return { id: user.id };
  }

  @Public()
  @Get('open')
  open() {
    return { ok: true };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }
}

describe('login, sessions and the guard', () => {
  let app: INestApplication;
  let store: FakeStore;
  let mailer: FakeMailer;
  const server = () => app.getHttpServer() as App;

  beforeEach(async () => {
    store = new FakeStore();
    mailer = new FakeMailer();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController, MeController, ProbeController],
      providers: [
        AuthService,
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: AccountStore, useValue: store },
        { provide: Mailer, useValue: mailer },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  async function confirmedUser(email = 'ada@example.com') {
    await request(server())
      .post('/auth/register')
      .send({ email, password: PASSWORD })
      .expect(202);
    await request(server())
      .post('/auth/confirm')
      .send({ token: mailer.sent.at(-1)!.token })
      .expect(204);
  }

  const login = (email = 'ada@example.com', password = PASSWORD) =>
    request(server()).post('/auth/login').send({ email, password });

  it('logs a confirmed user in and the token opens protected routes', async () => {
    await confirmedUser();
    const res = await login('Ada@Example.com').expect(200);
    expect(typeof res.body.token).toBe('string');
    expect(new Date(res.body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    const me = await request(server())
      .get('/private')
      .set('Authorization', `Bearer ${res.body.token}`)
      .expect(200);
    expect(me.body.id).toBe(store.users[0].id);
  });

  it('stores only a hash of the session token', async () => {
    await confirmedUser();
    const { body } = await login().expect(200);
    expect(store.sessions.size).toBe(1);
    expect([...store.sessions.keys()].join()).not.toContain(body.token);
  });

  it('refuses a wrong password and an unknown email with the same 401', async () => {
    await confirmedUser();
    const wrong = await login('ada@example.com', 'not the password!').expect(
      401,
    );
    const unknown = await login('nobody@example.com').expect(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(store.sessions.size).toBe(0);
  });

  it('refuses an account that is not confirmed, only after the right password', async () => {
    await request(server())
      .post('/auth/register')
      .send({ email: 'ada@example.com', password: PASSWORD })
      .expect(202);
    await login().expect(403);
    await login('ada@example.com', 'not the password!').expect(401);
    expect(store.sessions.size).toBe(0);
  });

  it('refuses an account without a password (created through OAuth)', async () => {
    store.users.push({
      id: 'u9',
      email: 'g@example.com',
      passwordHash: null,
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
    });
    await login('g@example.com', PASSWORD).expect(401);
  });

  it('answers 401 without a session, with a bad token or an expired one', async () => {
    await request(server()).get('/private').expect(401);
    await request(server())
      .get('/private')
      .set('Authorization', 'Bearer nope')
      .expect(401);
    await request(server())
      .get('/private')
      .set('Authorization', 'Basic abc')
      .expect(401);

    await confirmedUser();
    const { body } = await login().expect(200);
    for (const s of store.sessions.values()) {
      s.expiresAt = new Date(Date.now() - 1000);
    }
    await request(server())
      .get('/private')
      .set('Authorization', `Bearer ${body.token}`)
      .expect(401);
  });

  it('keeps public routes open', async () => {
    await request(server()).get('/open').expect(200);
    await request(server()).get('/health').expect(200);
  });

  it('logs out: the token stops working', async () => {
    await confirmedUser();
    const { body } = await login().expect(200);
    const auth = `Bearer ${body.token}`;
    await request(server())
      .post('/auth/logout')
      .set('Authorization', auth)
      .expect(204);
    await request(server())
      .get('/private')
      .set('Authorization', auth)
      .expect(401);
    expect(store.sessions.size).toBe(0);
  });

  it('logout needs a session', async () => {
    await request(server()).post('/auth/logout').expect(401);
  });

  it('keeps two sessions independent', async () => {
    await confirmedUser();
    const a = (await login().expect(200)).body.token as string;
    const b = (await login().expect(200)).body.token as string;
    await request(server())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${a}`)
      .expect(204);
    await request(server())
      .get('/private')
      .set('Authorization', `Bearer ${b}`)
      .expect(200);
  });

  describe('GET /me', () => {
    const me = (token?: string) => {
      const req = request(server()).get('/me');
      return token ? req.set('Authorization', `Bearer ${token}`) : req;
    };

    it('returns the account of the session, and nothing else', async () => {
      await confirmedUser();
      const { body } = await login().expect(200);
      const res = await me(body.token).expect(200);
      const user = store.users[0];
      expect(res.body).toEqual({
        id: user.id,
        email: 'ada@example.com',
        createdAt: user.createdAt.toISOString(),
      });
    });

    it('answers 401 without a session, with a bad token or an expired one', async () => {
      await confirmedUser();
      const { body } = await login().expect(200);
      await me().expect(401);
      await me('not-a-token').expect(401);
      for (const s of store.sessions.values()) s.expiresAt = new Date(0);
      await me(body.token).expect(401);
    });

    it('answers 401 after logout', async () => {
      await confirmedUser();
      const { body } = await login().expect(200);
      await request(server())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${body.token}`)
        .expect(204);
      await me(body.token).expect(401);
    });

    it('answers 401 when the user no longer exists', async () => {
      await confirmedUser();
      const { body } = await login().expect(200);
      store.users = [];
      await me(body.token).expect(401);
    });
  });
});
