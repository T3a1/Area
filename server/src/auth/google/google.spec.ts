import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash, randomBytes } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AccountStore } from '../account-store.js';
import { AuthService } from '../auth.service.js';
import { Mailer } from '../mailer.js';
import { FakeMailer, FakeStore, PASSWORD } from '../testing.js';
import { GoogleConfig } from './google-config.js';
import { GoogleController } from './google.controller.js';
import { GoogleService } from './google.service.js';

const CLIENT_ID = 'client-id';
const RETURN_URL = 'area://auth/google';
const VERIFIER = randomBytes(32).toString('base64url');
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');

describe('Google sign-in', () => {
  let app: INestApplication;
  let store: FakeStore;
  let auth: AuthService;
  const server = () => app.getHttpServer() as App;

  beforeEach(async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', CLIENT_ID);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'client-secret');
    store = new FakeStore();
    const moduleRef = await Test.createTestingModule({
      controllers: [GoogleController],
      providers: [
        AuthService,
        GoogleService,
        GoogleConfig,
        { provide: AccountStore, useValue: store },
        { provide: Mailer, useValue: new FakeMailer() },
      ],
    }).compile();
    auth = moduleRef.get(AuthService);
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const startQuery = {
    client_id: 'area',
    response_type: 'code',
    redirect_uri: RETURN_URL,
    state: 'client-state',
    code_challenge: CHALLENGE,
    code_challenge_method: 'S256',
  };

  async function start() {
    const response = await request(server())
      .get('/auth/google')
      .query(startQuery)
      .expect(302);
    return new URL(response.headers.location);
  }

  /** The mocked provider: answers the token request with these claims. */
  function provider(claims: Record<string, unknown>) {
    const payload = {
      iss: 'https://accounts.google.com',
      aud: CLIENT_ID,
      exp: Math.floor(Date.now() / 1000) + 300,
      sub: 'google-1',
      email: 'Ada@Gmail.com',
      email_verified: true,
      ...claims,
    };
    const idToken = `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;
    const fetchMock = vi.fn(async () => Response.json({ id_token: idToken }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  async function signIn(claims: Record<string, unknown> = {}) {
    const google = await start();
    provider({ nonce: google.searchParams.get('nonce'), ...claims });
    const response = await request(server())
      .get('/auth/google/callback')
      .query({ code: 'google-code', state: google.searchParams.get('state') })
      .expect(302);
    const back = new URL(response.headers.location);
    expect(back.searchParams.get('state')).toBe('client-state');
    return back.searchParams;
  }

  const exchange = (code: string, codeVerifier = VERIFIER) =>
    request(server()).post('/auth/google/session').send({ code, codeVerifier });

  it('sends the browser to Google with state, nonce and the server callback', async () => {
    const google = await start();
    expect(google.origin).toBe('https://accounts.google.com');
    expect(google.searchParams.get('scope')).toBe('openid email');
    expect(google.searchParams.get('state')).toBeTruthy();
    expect(google.searchParams.get('nonce')).toBeTruthy();
    expect(google.searchParams.get('redirect_uri')).toBe(
      'http://localhost:8080/auth/google/callback',
    );
  });

  it('refuses an unknown redirect_uri and a missing challenge', async () => {
    await request(server())
      .get('/auth/google')
      .query({ ...startQuery, redirect_uri: 'https://evil.example/cb' })
      .expect(400);
    await request(server())
      .get('/auth/google')
      .query({ ...startQuery, code_challenge: undefined })
      .expect(400);
  });

  it('answers 503 when Google is not configured', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', '');
    await request(server()).get('/auth/google').query(startQuery).expect(503);
  });

  it('creates a user, then finds the same one again', async () => {
    const first = await signIn();
    const session = await exchange(first.get('code')!).expect(200);
    expect(await auth.authenticate(session.body.token)).toEqual({ id: 'u1' });
    expect(store.users[0].email).toBe('ada@gmail.com');
    expect(store.users[0].passwordHash).toBeNull();

    await signIn({ email: 'renamed@gmail.com' });
    expect(store.users).toHaveLength(1);
  });

  it('links a confirmed account and keeps its password', async () => {
    const user = await store.createUser('ada@gmail.com', 'hash');
    user.emailVerifiedAt = new Date() as never;
    await signIn();
    expect(store.users).toHaveLength(1);
    expect(store.users[0].passwordHash).toBe('hash');
  });

  it('removes the password of an unconfirmed account it takes over', async () => {
    await auth.register('ada@gmail.com', PASSWORD);
    await signIn();
    expect(store.users[0].passwordHash).toBeNull();
    expect(store.confirmations.size).toBe(0);
  });

  it('does not link an address that Google does not host', async () => {
    await store.createUser('ada@example.com', 'hash');
    const back = await signIn({ email: 'ada@example.com' });
    expect(back.get('error')).toBe('account_exists');
    expect(store.identities.size).toBe(0);
  });

  it.each([
    ['nonce', { nonce: 'other' }, 'server_error'],
    ['audience', { aud: 'other' }, 'server_error'],
    ['issuer', { iss: 'https://evil.example' }, 'server_error'],
    ['expiry', { exp: 1 }, 'server_error'],
    ['verified email', { email_verified: false }, 'email_not_verified'],
  ])('refuses a wrong %s', async (_name, claims, error) => {
    const back = await signIn(claims);
    expect(back.get('error')).toBe(error);
    expect(back.has('code')).toBe(false);
    expect(store.users).toHaveLength(0);
  });

  it('refuses a forged state without calling Google', async () => {
    const google = await start();
    const fetchMock = provider({});
    await request(server())
      .get('/auth/google/callback')
      .query({ code: 'c', state: `${google.searchParams.get('state')}x` })
      .expect(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a cancelled sign-in', async () => {
    const google = await start();
    const response = await request(server())
      .get('/auth/google/callback')
      .query({
        error: 'access_denied',
        state: google.searchParams.get('state'),
      })
      .expect(302);
    expect(response.headers.location).toContain('error=access_denied');
  });

  it('gives a session once, only to the holder of the verifier', async () => {
    const code = (await signIn()).get('code')!;
    await exchange(code).expect(200);
    await exchange(code).expect(400);

    const stolen = (await signIn()).get('code')!;
    await exchange(stolen, 'x'.repeat(43)).expect(400);
    await exchange(stolen).expect(400);
  });
});
