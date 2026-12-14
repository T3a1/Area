import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Subscription, Token } from '../database/entities/index.js';
import {
  TEST_USER_HEADER,
  useTestUser,
} from '../workflows/testing/workflow-fixtures.js';
import { AesGcmTokenCipher } from './aes-gcm-token-cipher.js';
import { OauthCallbackController } from './oauth-callback.controller.js';
import { OauthConfig } from './oauth-config.js';
import { createState } from './oauth-state.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import {
  NotSubscribedError,
  SubscriptionsService,
} from './subscriptions.service.js';
import { TokenCipher, TokenDecryptionError } from './token-cipher.js';

type Where<T> = Partial<T>;

class InMemoryRepository<T extends { id: string; createdAt: Date }> {
  rows: T[] = [];

  constructor(private readonly entity: new () => T) {}

  private matches(row: T, where: Where<T>): boolean {
    return Object.entries(where).every(
      ([key, value]) => row[key as keyof T] === value,
    );
  }

  create(data: Partial<T>): T {
    return Object.assign(new this.entity(), data);
  }

  async save(row: T): Promise<T> {
    if (!row.id) {
      Object.assign(row, { id: randomUUID(), createdAt: new Date() });
      this.rows.push(row);
    }
    return row;
  }

  async find({ where }: { where: Where<T> }): Promise<T[]> {
    return this.rows.filter((row) => this.matches(row, where));
  }

  async findOneBy(where: Where<T>): Promise<T | null> {
    return this.rows.find((row) => this.matches(row, where)) ?? null;
  }

  async delete(where: Where<T>) {
    const before = this.rows.length;
    this.rows = this.rows.filter((row) => !this.matches(row, where));
    return { affected: before - this.rows.length, raw: [] };
  }
}

const RETURN_TO = 'http://localhost:8081/services';
const STATE_SECRET = 'state-secret-for-tests';
const KEYS = `k1:${Buffer.alloc(32, 7).toString('base64')}`;

describe('OAuth2 subscriptions', () => {
  let app: INestApplication<App>;
  let subscriptions: InMemoryRepository<Subscription>;
  let tokens: InMemoryRepository<Token>;
  let fetchMock: ReturnType<typeof vi.spyOn<typeof globalThis, 'fetch'>>;
  const alice = randomUUID();
  const bob = randomUUID();

  async function start() {
    subscriptions = new InMemoryRepository(Subscription);
    tokens = new InMemoryRepository(Token);
    const module = await Test.createTestingModule({
      controllers: [SubscriptionsController, OauthCallbackController],
      providers: [
        OauthConfig,
        SubscriptionsService,
        { provide: TokenCipher, useClass: AesGcmTokenCipher },
        { provide: getRepositoryToken(Subscription), useValue: subscriptions },
        { provide: getRepositoryToken(Token), useValue: tokens },
      ],
    }).compile();
    app = module.createNestApplication();
    useTestUser(app);
    await app.init();
  }

  const http = () => request(app.getHttpServer());
  const as = (user: string) => ({
    get: (url: string) => http().get(url).set(TEST_USER_HEADER, user),
    post: (url: string) => http().post(url).set(TEST_USER_HEADER, user),
    delete: (url: string) => http().delete(url).set(TEST_USER_HEADER, user),
  });

  function providerAnswers(body: unknown, status = 200) {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  }

  async function stateFor(user: string, body: object = {}): Promise<string> {
    const response = await as(user)
      .post('/subscriptions/github')
      .send(body)
      .expect(200);
    return new URL(response.body.authorizeUrl).searchParams.get('state')!;
  }

  async function subscribe(user: string, accessToken = 'gho_clear_token') {
    providerAnswers({ access_token: accessToken, scope: 'public_repo' });
    const state = await stateFor(user);
    await http()
      .get('/oauth/callback/github')
      .query({ code: 'the-code', state })
      .expect(302);
  }

  beforeEach(async () => {
    vi.stubEnv('GITHUB_CLIENT_ID', 'client-id');
    vi.stubEnv('GITHUB_CLIENT_SECRET', 'client-secret');
    vi.stubEnv('OAUTH_CALLBACK_BASE_URL', 'http://localhost:8081/api/');
    vi.stubEnv('OAUTH_RETURN_URLS', `${RETURN_TO}, area://services`);
    vi.stubEnv('OAUTH_STATE_SECRET', STATE_SECRET);
    vi.stubEnv('TOKEN_ENCRYPTION_KEYS', KEYS);
    fetchMock = vi.spyOn(globalThis, 'fetch');
    await start();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe('gmail', () => {
    async function connect(answer: object) {
      vi.stubEnv('GOOGLE_CLIENT_ID', 'google-id');
      vi.stubEnv('GOOGLE_CLIENT_SECRET', 'google-secret');
      const { body } = await as(alice)
        .post('/subscriptions/gmail')
        .send({ returnTo: 'area://services' })
        .expect(200);
      const url = new URL(body.authorizeUrl);
      providerAnswers(answer);
      const response = await http()
        .get('/oauth/callback/gmail')
        .query({ code: 'the-code', state: url.searchParams.get('state') })
        .expect(302);
      fetchMock.mockClear();
      return { url, location: response.headers.location };
    }

    const accessToken = () =>
      app.get(SubscriptionsService).accessToken(alice, 'gmail');

    const expired = {
      access_token: 'ya29_clear_old',
      refresh_token: 'clear_refresh',
      expires_in: 0,
    };

    it('asks Google for offline access to send mails', async () => {
      const { url, location } = await connect({ access_token: 'ya29_clear' });

      expect(url.origin + url.pathname).toBe(
        'https://accounts.google.com/o/oauth2/v2/auth',
      );
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        client_id: 'google-id',
        redirect_uri: 'http://localhost:8081/api/oauth/callback/gmail',
        scope: 'https://www.googleapis.com/auth/gmail.send',
        access_type: 'offline',
        prompt: 'consent',
      });
      expect(location).toBe('area://services?service=gmail&status=connected');
    });

    it('uses a token that is still valid without calling Google', async () => {
      await connect({ ...expired, expires_in: 3600 });

      expect(await accessToken()).toBe('ya29_clear_old');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('renews an expired token and keeps the refresh token', async () => {
      await connect(expired);
      const refreshToken = tokens.rows[0].refreshTokenCiphertext;
      providerAnswers({ access_token: 'ya29_clear_new', expires_in: 3600 });

      expect(await accessToken()).toBe('ya29_clear_new');
      expect(await accessToken()).toBe('ya29_clear_new');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(
        Object.fromEntries(fetchMock.mock.calls[0][1]!.body as URLSearchParams),
      ).toEqual({
        grant_type: 'refresh_token',
        client_id: 'google-id',
        client_secret: 'google-secret',
        refresh_token: 'clear_refresh',
      });
      expect(tokens.rows[0].refreshTokenCiphertext).toBe(refreshToken);
      expect(JSON.stringify(tokens.rows)).not.toContain('clear');
    });

    it('asks to reconnect when Google revoked the refresh token', async () => {
      await connect(expired);
      providerAnswers({ error: 'invalid_grant' }, 400);

      await expect(accessToken()).rejects.toThrow(NotSubscribedError);
    });

    it('asks to reconnect when there is no refresh token', async () => {
      await connect({ access_token: 'ya29_clear', expires_in: 0 });

      await expect(accessToken()).rejects.toThrow(NotSubscribedError);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('does not ask to reconnect when Google is down', async () => {
      await connect(expired);
      providerAnswers({}, 503);

      await expect(accessToken()).rejects.toThrow(
        'Could not refresh the gmail token.',
      );
    });
  });

  it('answers 401 without an authenticated user', async () => {
    await http().get('/subscriptions').expect(401);
    await http().post('/subscriptions/github').expect(401);
    await http().delete('/subscriptions/github').expect(401);
  });

  describe('subscribe', () => {
    it('returns the provider address with client, redirect, scope and state', async () => {
      const { body } = await as(alice)
        .post('/subscriptions/github')
        .expect(200);
      const url = new URL(body.authorizeUrl);

      expect(url.origin + url.pathname).toBe(
        'https://github.com/login/oauth/authorize',
      );
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        response_type: 'code',
        client_id: 'client-id',
        redirect_uri: 'http://localhost:8081/api/oauth/callback/github',
        scope: 'public_repo',
      });
      expect(url.searchParams.get('state')).toEqual(expect.any(String));
      expect(body.authorizeUrl).not.toContain('client-secret');
      expect(subscriptions.rows).toHaveLength(0);
    });

    it('answers 404 for an unknown service', async () => {
      await as(alice).post('/subscriptions/unknown').expect(404);
    });

    it('answers 503 when the service has no client credentials', async () => {
      vi.stubEnv('GITHUB_CLIENT_SECRET', '');
      await as(alice).post('/subscriptions/github').expect(503);
    });

    it('accepts a listed returnTo and refuses any other', async () => {
      await as(alice)
        .post('/subscriptions/github')
        .send({ returnTo: 'area://services' })
        .expect(200);
      await as(alice)
        .post('/subscriptions/github')
        .send({ returnTo: 'https://evil.example/steal' })
        .expect(400);
    });
  });

  describe('callback', () => {
    it('exchanges the code, stores the tokens encrypted and returns to the client', async () => {
      providerAnswers({
        access_token: 'gho_clear_token',
        refresh_token: 'ghr_clear_refresh',
        expires_in: 3600,
        scope: 'public_repo,read:user',
      });
      const state = await stateFor(alice);

      const response = await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', state })
        .expect(302);

      expect(response.headers.location).toBe(
        `${RETURN_TO}?service=github&status=connected`,
      );

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://github.com/login/oauth/access_token');
      expect(Object.fromEntries(init!.body as URLSearchParams)).toEqual({
        grant_type: 'authorization_code',
        client_id: 'client-id',
        client_secret: 'client-secret',
        code: 'the-code',
        redirect_uri: 'http://localhost:8081/api/oauth/callback/github',
      });

      expect(subscriptions.rows).toMatchObject([
        { userId: alice, service: 'github' },
      ]);
      expect(tokens.rows).toHaveLength(1);
      const [token] = tokens.rows;
      expect(token.subscriptionId).toBe(subscriptions.rows[0].id);
      expect(token.scopes).toEqual(['public_repo', 'read:user']);
      expect(token.expiresAt).toBeInstanceOf(Date);
      expect(JSON.stringify(tokens.rows)).not.toContain('clear');
      expect(token.accessTokenCiphertext).toMatch(/^v1:k1:/);
      expect(token.refreshTokenCiphertext).toMatch(/^v1:k1:/);
      const cipher = app.get(TokenCipher);
      const owner = { service: 'github', userId: alice };
      expect(
        cipher.decrypt(token.accessTokenCiphertext, {
          ...owner,
          kind: 'access',
        }),
      ).toBe('gho_clear_token');
      expect(
        cipher.decrypt(token.refreshTokenCiphertext!, {
          ...owner,
          kind: 'refresh',
        }),
      ).toBe('ghr_clear_refresh');

      const { body } = await as(alice).get('/subscriptions').expect(200);
      expect(body).toEqual([
        { service: 'github', createdAt: expect.any(String) },
      ]);
      expect((await as(bob).get('/subscriptions')).body).toEqual([]);
    });

    it('returns to the address chosen at subscribe time', async () => {
      providerAnswers({ access_token: 'gho_clear_token' });
      const state = await stateFor(alice, { returnTo: 'area://services' });
      const response = await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', state })
        .expect(302);
      expect(response.headers.location).toBe(
        'area://services?service=github&status=connected',
      );
    });

    it('answers with JSON when the server lists no client address', async () => {
      vi.stubEnv('OAUTH_RETURN_URLS', '');
      providerAnswers({ access_token: 'gho_clear_token' });
      const state = await stateFor(alice);
      const { body } = await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', state })
        .expect(200);
      expect(body).toEqual({ service: 'github', status: 'connected' });
    });

    it('replaces the tokens when the user subscribes again', async () => {
      await subscribe(alice, 'gho_clear_first');
      await subscribe(alice, 'gho_clear_second');
      expect(subscriptions.rows).toHaveLength(1);
      expect(tokens.rows).toHaveLength(1);
      expect(
        await app.get(SubscriptionsService).accessToken(alice, 'github'),
      ).toBe('gho_clear_second');
    });

    it.each([
      ['a missing state', () => undefined],
      ['a state that was altered', (state: string) => `${state}x`],
      [
        'a state signed with another key',
        () =>
          createState(
            { userId: alice, service: 'github', returnTo: null },
            'another-secret',
          ),
      ],
      [
        'a state made for another service',
        () =>
          createState(
            { userId: alice, service: 'discord', returnTo: null },
            STATE_SECRET,
          ),
      ],
      [
        'an expired state',
        () =>
          createState(
            { userId: alice, service: 'github', returnTo: null },
            STATE_SECRET,
            Date.now() - 3_600_000,
          ),
      ],
    ])('answers 400 and stores nothing with %s', async (_name, make) => {
      const state = make(await stateFor(alice));
      await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', ...(state ? { state } : {}) })
        .expect(400);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(subscriptions.rows).toHaveLength(0);
      expect(tokens.rows).toHaveLength(0);
    });

    it('reports an error to the client when the user refuses access', async () => {
      const state = await stateFor(alice);
      const response = await http()
        .get('/oauth/callback/github')
        .query({ error: 'access_denied', state })
        .expect(302);
      expect(response.headers.location).toBe(
        `${RETURN_TO}?service=github&status=error`,
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(subscriptions.rows).toHaveLength(0);
    });

    it.each([
      ['an error body', { error: 'bad_verification_code' }, 200],
      ['an HTTP error', { message: 'nope' }, 500],
    ])(
      'reports an error when the provider answers the code with %s',
      async (_name, body, status) => {
        providerAnswers(body, status);
        const state = await stateFor(alice);
        const response = await http()
          .get('/oauth/callback/github')
          .query({ code: 'bad-code', state })
          .expect(302);
        expect(response.headers.location).toContain('status=error');
        expect(subscriptions.rows).toHaveLength(0);
        expect(tokens.rows).toHaveLength(0);
      },
    );

    it('stores nothing when the server has no encryption key', async () => {
      await app.close();
      vi.stubEnv('TOKEN_ENCRYPTION_KEYS', '');
      await start();
      providerAnswers({ access_token: 'gho_clear_token' });
      const state = await stateFor(alice);
      await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', state })
        .expect(503);
      expect(subscriptions.rows).toHaveLength(0);
      expect(tokens.rows).toHaveLength(0);
    });
  });

  describe('stored tokens', () => {
    const service = () => app.get(SubscriptionsService);

    it('gives a node the clear access token of its user', async () => {
      await subscribe(alice, 'gho_clear_alice');
      await subscribe(bob, 'gho_clear_bob');
      expect(await service().accessToken(alice, 'github')).toBe(
        'gho_clear_alice',
      );
      expect(await service().accessToken(bob, 'github')).toBe('gho_clear_bob');
    });

    it('refuses when the user is not subscribed', async () => {
      await expect(service().accessToken(alice, 'github')).rejects.toThrow(
        NotSubscribedError,
      );
    });

    it('rejects a stored token with one altered character', async () => {
      await subscribe(alice);
      const [row] = tokens.rows;
      const index = row.accessTokenCiphertext.lastIndexOf(':') - 1;
      const original = row.accessTokenCiphertext[index];
      row.accessTokenCiphertext =
        row.accessTokenCiphertext.slice(0, index) +
        (original === 'A' ? 'B' : 'A') +
        row.accessTokenCiphertext.slice(index + 1);
      await expect(service().accessToken(alice, 'github')).rejects.toThrow(
        TokenDecryptionError,
      );
    });

    it('rejects a ciphertext copied from another user', async () => {
      await subscribe(alice, 'gho_clear_alice');
      await subscribe(bob, 'gho_clear_bob');
      const ofAlice = tokens.rows.find(
        (row) => row.subscriptionId === subscriptions.rows[0].id,
      )!;
      const ofBob = tokens.rows.find((row) => row !== ofAlice)!;
      ofBob.accessTokenCiphertext = ofAlice.accessTokenCiphertext;
      await expect(service().accessToken(bob, 'github')).rejects.toThrow(
        TokenDecryptionError,
      );
    });

    it('writes no token, clear or encrypted, to the logs of a subscription', async () => {
      const written: string[] = [];
      const capture = (chunk: unknown) => {
        written.push(String(chunk));
        return true;
      };
      vi.spyOn(process.stdout, 'write').mockImplementation(capture);
      vi.spyOn(process.stderr, 'write').mockImplementation(capture);
      for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
        vi.spyOn(console, method).mockImplementation((...args) => {
          written.push(args.map(String).join(' '));
        });
      }

      providerAnswers({
        access_token: 'gho_clear_token',
        refresh_token: 'ghr_clear_refresh',
      });
      const state = await stateFor(alice);
      await http()
        .get('/oauth/callback/github')
        .query({ code: 'the-code', state })
        .expect(302);
      await service().accessToken(alice, 'github');
      tokens.rows[0].accessTokenCiphertext += 'x';
      await service()
        .accessToken(alice, 'github')
        .catch((error: Error) => written.push(String(error.stack)));
      await as(alice).delete('/subscriptions/github').expect(204);

      const logs = written.join('\n');
      expect(logs).not.toContain('gho_clear_token');
      expect(logs).not.toContain('ghr_clear_refresh');
      expect(logs).not.toMatch(/v1:k1:/);
    });
  });

  describe('unsubscribe', () => {
    it('deletes the subscription and its tokens, for this user only', async () => {
      await subscribe(alice);
      await subscribe(bob);

      await as(alice).delete('/subscriptions/github').expect(204);

      expect(subscriptions.rows).toMatchObject([{ userId: bob }]);
      expect(tokens.rows).toMatchObject([
        { subscriptionId: subscriptions.rows[0].id },
      ]);
      expect((await as(alice).get('/subscriptions')).body).toEqual([]);
    });

    it('answers 404 when there is no subscription', async () => {
      await as(alice).delete('/subscriptions/github').expect(404);
    });
  });
});
