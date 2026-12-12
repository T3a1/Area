import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AccountStore, type AccountRecord } from './account-store.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { Mailer } from './mailer.js';
import { PasswordHasher } from './password-hasher.js';

interface FakeUser extends AccountRecord {
  email: string;
  passwordHash: string;
}

class FakeStore extends AccountStore {
  users: FakeUser[] = [];
  confirmations = new Map<string, { userId: string; expiresAt: Date }>();

  static key(hash: Buffer): string {
    return hash.toString('hex');
  }

  async findByEmail(email: string) {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async createUser(email: string, passwordHash: string) {
    const user = {
      id: `u${this.users.length + 1}`,
      email,
      passwordHash,
      emailVerifiedAt: null,
    };
    this.users.push(user);
    return user;
  }
  async saveConfirmation(userId: string, tokenHash: Buffer, expiresAt: Date) {
    for (const [hash, c] of this.confirmations) {
      if (c.userId === userId) this.confirmations.delete(hash);
    }
    this.confirmations.set(FakeStore.key(tokenHash), { userId, expiresAt });
  }
  async consumeConfirmation(tokenHash: Buffer, now: Date) {
    const key = FakeStore.key(tokenHash);
    const found = this.confirmations.get(key);
    if (!found || found.expiresAt <= now) return false;
    this.confirmations.delete(key);
    const user = this.users.find((u) => u.id === found.userId);
    if (user) user.emailVerifiedAt = now;
    return true;
  }
}

class FakeMailer extends Mailer {
  sent: { to: string; token: string }[] = [];
  async sendConfirmation(to: string, token: string) {
    this.sent.push({ to, token });
  }
}

const PASSWORD = 'correct horse battery';

describe('PasswordHasher', () => {
  const hasher = new PasswordHasher();

  it('verifies the right password and refuses a wrong one', async () => {
    const hash = await hasher.hash(PASSWORD);
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hash).not.toContain(PASSWORD);
    expect(await hasher.verify(PASSWORD, hash)).toBe(true);
    expect(await hasher.verify('another password!', hash)).toBe(false);
  });

  it('salts: the same password gives two different hashes', async () => {
    expect(await hasher.hash(PASSWORD)).not.toBe(await hasher.hash(PASSWORD));
  });

  it('refuses a value that is not a hash', async () => {
    expect(await hasher.verify(PASSWORD, 'plain')).toBe(false);
    expect(await hasher.verify(PASSWORD, '$argon2id$v=19$m=x$a$b')).toBe(false);
  });
});

describe('auth endpoints', () => {
  let app: INestApplication;
  let store: FakeStore;
  let mailer: FakeMailer;
  const server = () => app.getHttpServer() as App;

  beforeEach(async () => {
    store = new FakeStore();
    mailer = new FakeMailer();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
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

  const register = (email = 'Ada@Example.com', password = PASSWORD) =>
    request(server()).post('/auth/register').send({ email, password });

  it('registers: hashed password, lower-cased email, one mail, unconfirmed', async () => {
    await register().expect(202);
    expect(store.users).toHaveLength(1);
    expect(store.users[0].email).toBe('ada@example.com');
    expect(store.users[0].passwordHash).toMatch(/^\$argon2id\$/);
    expect(store.users[0].emailVerifiedAt).toBeNull();
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe('ada@example.com');
  });

  it('stores only a hash of the token it mails', async () => {
    await register().expect(202);
    const { token } = mailer.sent[0];
    expect(store.confirmations.has(token)).toBe(false);
    expect(store.confirmations.size).toBe(1);
  });

  it('rejects an invalid email, a short password and unknown fields', async () => {
    await register('not-an-email').expect(400);
    await register('a@b.co', 'short').expect(400);
    await request(server())
      .post('/auth/register')
      .send({ email: 'a@b.co', password: PASSWORD, isAdmin: true })
      .expect(400);
    expect(store.users).toHaveLength(0);
  });

  it('confirms the account with the mailed token', async () => {
    await register().expect(202);
    await request(server())
      .post('/auth/confirm')
      .send({ token: mailer.sent[0].token })
      .expect(204);
    expect(store.users[0].emailVerifiedAt).not.toBeNull();
  });

  it('refuses a token that was already used', async () => {
    await register().expect(202);
    const body = { token: mailer.sent[0].token };
    await request(server()).post('/auth/confirm').send(body).expect(204);
    await request(server()).post('/auth/confirm').send(body).expect(400);
  });

  it('refuses an unknown token', async () => {
    await request(server())
      .post('/auth/confirm')
      .send({ token: 'nope' })
      .expect(400);
  });

  it('refuses an expired token', async () => {
    await register().expect(202);
    for (const c of store.confirmations.values()) {
      c.expiresAt = new Date(Date.now() - 1000);
    }
    await request(server())
      .post('/auth/confirm')
      .send({ token: mailer.sent[0].token })
      .expect(400);
    expect(store.users[0].emailVerifiedAt).toBeNull();
  });

  it('answers the same for an address that is already confirmed, and sends nothing', async () => {
    await register().expect(202);
    await request(server())
      .post('/auth/confirm')
      .send({ token: mailer.sent[0].token })
      .expect(204);
    const res = await register(
      'ada@example.com',
      'a different password',
    ).expect(202);
    expect(res.body).toEqual({});
    expect(mailer.sent).toHaveLength(1);
    expect(store.users).toHaveLength(1);
  });

  it('resends a new link for an address that is not confirmed yet', async () => {
    await register().expect(202);
    await register().expect(202);
    expect(store.users).toHaveLength(1);
    expect(mailer.sent).toHaveLength(2);
    expect(mailer.sent[0].token).not.toBe(mailer.sent[1].token);
    await request(server())
      .post('/auth/confirm')
      .send({ token: mailer.sent[0].token })
      .expect(400);
  });
});
