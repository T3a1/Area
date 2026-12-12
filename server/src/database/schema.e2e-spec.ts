import { Test, type TestingModule } from '@nestjs/testing';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, QueryFailedError } from 'typeorm';
import { DatabaseModule } from './database.module.js';
import {
  EVENT_DEDUP_CONSTRAINT,
  EmailConfirmation,
  Event,
  Hook,
  Identity,
  Run,
  Session,
  Subscription,
  Token,
  User,
  Workflow,
} from './entities/index.js';

// Needs a PostgreSQL 18 server: `DATABASE_URL` must point to it with a role
// allowed to create databases. The test creates its own database and drops
// it at the end, so it never touches the data of the database in the URL.
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set: the schema e2e test needs it');
}

const testDbName = `area_test_${randomUUID().replaceAll('-', '')}`;
const testUrl = withDatabase(baseUrl, testDbName);

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

async function withAdmin(sql: string): Promise<void> {
  const admin = new DataSource({ type: 'postgres', url: baseUrl });
  await admin.initialize();
  try {
    await admin.query(sql);
  } finally {
    await admin.destroy();
  }
}

const tables = [
  'users',
  'identities',
  'subscriptions',
  'tokens',
  'workflows',
  'hooks',
  'events',
  'runs',
  'email_confirmations',
  'sessions',
];

/** What the auth module stores: the SHA-256 of a random token. */
function tokenHash(): Buffer {
  return createHash('sha256').update(randomBytes(32)).digest();
}

const inOneDay = () => new Date(Date.now() + 24 * 3600 * 1000);

describe('database schema (e2e)', () => {
  let moduleRef: TestingModule;
  let db: DataSource;

  beforeAll(async () => {
    await withAdmin(`CREATE DATABASE "${testDbName}"`);
    process.env.DATABASE_URL = testUrl;
    // Same module as the server: migrations run while it starts.
    moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();
    await moduleRef.init();
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef?.close();
    process.env.DATABASE_URL = baseUrl;
    await withAdmin(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  });

  async function seedHook(email = `${randomUUID()}@example.com`) {
    const user = await db.getRepository(User).save({ email });
    const workflow = await db.getRepository(Workflow).save({
      userId: user.id,
      name: 'demo',
      definition: { version: 1 },
    });
    const hook = await db
      .getRepository(Hook)
      .save({ workflowId: workflow.id, cursor: { since: 0 } });
    return { user, workflow, hook };
  }

  it('creates every table when the server starts', async () => {
    const rows: { table_name: string }[] = await db.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'`,
    );
    const names = rows.map((r) => r.table_name);
    expect(names).toEqual(expect.arrayContaining([...tables, 'migrations']));
  });

  it('has no pending migration and matches the entities', async () => {
    expect(await db.showMigrations()).toBe(false);
    // What `migration:generate` would write: nothing.
    const diff = await db.driver.createSchemaBuilder().log();
    expect(diff.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('rejects the same external event twice for one hook', async () => {
    const { hook } = await seedHook();
    const events = db.getRepository(Event);
    // A fresh object per insert: `insert` writes the generated id back.
    const event = { hookId: hook.id, externalEventId: 'issue-42', payload: {} };

    await events.insert({ ...event });
    const duplicate = events.insert({ ...event });

    await expect(duplicate).rejects.toBeInstanceOf(QueryFailedError);
    await expect(duplicate).rejects.toMatchObject({
      driverError: { code: '23505', constraint: EVENT_DEDUP_CONSTRAINT },
    });
    expect(await events.countBy({ hookId: hook.id })).toBe(1);
  });

  it('accepts the same external event id on another hook', async () => {
    const first = await seedHook();
    const second = await seedHook();
    const events = db.getRepository(Event);
    const externalEventId = randomUUID();

    await events.insert({
      hookId: first.hook.id,
      externalEventId,
      payload: {},
    });
    await events.insert({
      hookId: second.hook.id,
      externalEventId,
      payload: {},
    });

    expect(await events.countBy({ externalEventId })).toBe(2);
  });

  it('deletes everything a user owns with the user', async () => {
    await db.query('TRUNCATE users CASCADE');
    const { user, workflow, hook } = await seedHook();
    await db
      .getRepository(Identity)
      .save({ userId: user.id, provider: 'github', providerUserId: '1' });
    const subscription = await db
      .getRepository(Subscription)
      .save({ userId: user.id, service: 'github' });
    await db.getRepository(Token).save({
      subscriptionId: subscription.id,
      accessTokenCiphertext: 'ciphertext',
      scopes: ['repo'],
    });
    const event = await db
      .getRepository(Event)
      .save({ hookId: hook.id, externalEventId: 'e1', payload: {} });
    await db
      .getRepository(Run)
      .save({ workflowId: workflow.id, eventId: event.id });
    await db.getRepository(EmailConfirmation).insert({
      tokenHash: tokenHash(),
      userId: user.id,
      expiresAt: inOneDay(),
    });
    await db.getRepository(Session).insert({
      userId: user.id,
      tokenHash: tokenHash(),
      expiresAt: inOneDay(),
    });

    await db.getRepository(User).delete(user.id);

    for (const table of tables) {
      const [{ count }]: { count: number }[] = await db.query(
        `SELECT count(*)::int AS count FROM "${table}"`,
      );
      expect({ table, count }).toEqual({ table, count: 0 });
    }
  });

  it('rejects an email that is not lower-cased', async () => {
    await expect(
      db.getRepository(User).insert({ email: 'Ada@Example.com' }),
    ).rejects.toMatchObject({ driverError: { code: '23514' } });
  });

  it('finds a session by its token hash and refuses a duplicate hash', async () => {
    const { user } = await seedHook();
    const sessions = db.getRepository(Session);
    const hash = tokenHash();
    const session = { userId: user.id, tokenHash: hash, expiresAt: inOneDay() };

    await sessions.insert({ ...session });
    const found = await sessions.findOneBy({ tokenHash: hash });
    expect(found?.userId).toBe(user.id);
    expect(found?.tokenHash.equals(hash)).toBe(true);

    await expect(sessions.insert({ ...session })).rejects.toMatchObject({
      driverError: { code: '23505', constraint: 'sessions_token_hash_key' },
    });
  });

  it('refuses a confirmation token hash used twice', async () => {
    const { user } = await seedHook();
    const confirmations = db.getRepository(EmailConfirmation);
    const row = {
      tokenHash: tokenHash(),
      userId: user.id,
      expiresAt: inOneDay(),
    };

    await confirmations.insert({ ...row });
    await expect(confirmations.insert({ ...row })).rejects.toMatchObject({
      driverError: { code: '23505', constraint: 'email_confirmations_pkey' },
    });
  });

  it('stores only 32-byte SHA-256 digests as token hashes', async () => {
    const { user } = await seedHook();
    const notADigest = Buffer.from('raw-token');

    await expect(
      db.getRepository(Session).insert({
        userId: user.id,
        tokenHash: notADigest,
        expiresAt: inOneDay(),
      }),
    ).rejects.toMatchObject({
      driverError: { code: '23514', constraint: 'sessions_token_hash_check' },
    });
    await expect(
      db.getRepository(EmailConfirmation).insert({
        tokenHash: notADigest,
        userId: user.id,
        expiresAt: inOneDay(),
      }),
    ).rejects.toMatchObject({
      driverError: {
        code: '23514',
        constraint: 'email_confirmations_token_hash_check',
      },
    });
  });
});
