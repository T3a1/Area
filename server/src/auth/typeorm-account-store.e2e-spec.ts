import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { DatabaseModule } from '../database/database.module.js';
import {
  EmailConfirmation,
  Session,
  User,
} from '../database/entities/index.js';
import { AuthService, hashToken } from './auth.service.js';
import { AccountStore } from './account-store.js';
import { Mailer } from './mailer.js';
import { TypeormAccountStore } from './typeorm-account-store.js';

// Needs a PostgreSQL 18 server, like the schema e2e test: it creates its own
// database from `DATABASE_URL` and drops it at the end.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set: this e2e test needs it');
}
const testDbName = `area_test_${randomUUID().replaceAll('-', '')}`;

async function withAdmin(sql: string): Promise<void> {
  const admin = new DataSource({ type: 'postgres', url: baseUrl });
  await admin.initialize();
  try {
    await admin.query(sql);
  } finally {
    await admin.destroy();
  }
}

class CapturingMailer extends Mailer {
  sent: { to: string; token: string }[] = [];
  async sendConfirmation(to: string, token: string) {
    this.sent.push({ to, token });
  }
}

describe('auth against PostgreSQL (e2e)', () => {
  let moduleRef: TestingModule;
  let db: DataSource;
  let auth: AuthService;
  const mailer = new CapturingMailer();

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    const url = new URL(baseUrl);
    url.pathname = `/${testDbName}`;
    process.env.DATABASE_URL = url.toString();
    moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
      providers: [
        AuthService,
        { provide: AccountStore, useClass: TypeormAccountStore },
        { provide: Mailer, useValue: mailer },
      ],
    }).compile();
    await moduleRef.init();
    db = moduleRef.get(DataSource);
    auth = moduleRef.get(AuthService);
  });

  afterAll(async () => {
    await moduleRef?.close();
    process.env.DATABASE_URL = baseUrl;
    await withAdmin(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  });

  const userByEmail = (email: string) =>
    db.getRepository(User).findOneByOrFail({ email });

  it('registers, then confirms: hashed password, token consumed, account active', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email.toUpperCase(), 'correct horse battery');
    const user = await userByEmail(email);
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.emailVerifiedAt).toBeNull();

    const { token } = mailer.sent.at(-1)!;
    const stored = await db.getRepository(EmailConfirmation).findOneByOrFail({
      userId: user.id,
    });
    expect(stored.tokenHash).toEqual(hashToken(token));

    await auth.confirm(token);
    expect((await userByEmail(email)).emailVerifiedAt).not.toBeNull();
    expect(
      await db.getRepository(EmailConfirmation).countBy({ userId: user.id }),
    ).toBe(0);
    await expect(auth.confirm(token)).rejects.toThrow();
  });

  it('refuses an expired token and keeps the account unconfirmed', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email, 'correct horse battery');
    const { token } = mailer.sent.at(-1)!;
    await expect(
      auth.confirm(token, new Date(Date.now() + 25 * 3600 * 1000)),
    ).rejects.toThrow();
    expect((await userByEmail(email)).emailVerifiedAt).toBeNull();
  });

  it('keeps one pending link per user when register is repeated', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email, 'correct horse battery');
    await auth.register(email, 'correct horse battery');
    const user = await userByEmail(email);
    expect(
      await db.getRepository(EmailConfirmation).countBy({ userId: user.id }),
    ).toBe(1);
  });

  it('survives two registrations of the same new address at once', async () => {
    const email = `${randomUUID()}@example.com`;
    await Promise.all([
      auth.register(email, 'correct horse battery'),
      auth.register(email, 'correct horse battery'),
    ]);
    expect(await db.getRepository(User).countBy({ email })).toBe(1);
  });

  it('logs in after confirmation, authenticates the token and revokes it', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email, 'correct horse battery');
    await expect(auth.login(email, 'correct horse battery')).rejects.toThrow(
      'not confirmed',
    );
    await auth.confirm(mailer.sent.at(-1)!.token);

    const { token, expiresAt } = await auth.login(
      email,
      'correct horse battery',
    );
    const user = await userByEmail(email);
    expect(await auth.authenticate(token)).toEqual({ id: user.id });
    const row = await db
      .getRepository(Session)
      .findOneByOrFail({ userId: user.id });
    expect(row.tokenHash).toEqual(hashToken(token));
    expect(row.expiresAt.getTime()).toBe(expiresAt.getTime());

    expect(
      await auth.authenticate(token, new Date(expiresAt.getTime() + 1)),
    ).toBeNull();
    await auth.logout(token);
    expect(await auth.authenticate(token)).toBeNull();
  });

  it('deletes the sessions of a deleted user', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email, 'correct horse battery');
    await auth.confirm(mailer.sent.at(-1)!.token);
    await auth.login(email, 'correct horse battery');
    const user = await userByEmail(email);
    await db.getRepository(User).delete({ id: user.id });
    expect(await db.getRepository(Session).countBy({ userId: user.id })).toBe(
      0,
    );
  });

  it('reads the profile of a user, and null for an unknown id', async () => {
    const email = `${randomUUID()}@example.com`;
    await auth.register(email, 'correct horse battery');
    const user = await userByEmail(email);
    const store = moduleRef.get(AccountStore);
    expect(await store.findProfile(user.id)).toEqual({
      id: user.id,
      email,
      createdAt: user.createdAt,
    });
    expect(await store.findProfile(randomUUID())).toBeNull();
  });

  it('creates, finds and links external identities', async () => {
    const store = moduleRef.get(AccountStore);
    const identity = {
      provider: 'google',
      subject: 'sub-1',
      email: 'oidc@gmail.com',
      ownsEmail: true,
    };
    const userId = await store.resolveIdentity(identity, new Date());
    expect(await store.resolveIdentity(identity, new Date())).toBe(userId);

    const pending = await store.createUser('pending@gmail.com', 'hash');
    const linked = await store.resolveIdentity(
      { ...identity, subject: 'sub-2', email: 'pending@gmail.com' },
      new Date(),
    );
    expect(linked).toBe(pending!.id);
    const credentials = await store.findCredentials('pending@gmail.com');
    expect(credentials?.passwordHash).toBeNull();
    expect(credentials?.emailVerifiedAt).not.toBeNull();

    await store.createUser('other@example.com', 'hash');
    expect(
      await store.resolveIdentity(
        {
          ...identity,
          subject: 'sub-3',
          email: 'other@example.com',
          ownsEmail: false,
        },
        new Date(),
      ),
    ).toBeNull();
  });
});
