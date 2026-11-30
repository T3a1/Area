// Step 3 (PostgreSQL): the same external event id inserted twice is rejected or ignored.

const { newClient, newPool } = require('./db');
const { result } = require('../lib');

const INSERT = 'INSERT INTO hook_events (hook_id, external_event_id) VALUES ($1, $2)';
const INSERT_IGNORE = `${INSERT} ON CONFLICT (hook_id, external_event_id) DO NOTHING`;

async function main() {
  const db = newClient();
  await db.connect();

  await db.query(`
    CREATE TABLE IF NOT EXISTS hook_events (
      id                SERIAL PRIMARY KEY,
      hook_id           INT NOT NULL,
      external_event_id TEXT NOT NULL,
      UNIQUE (hook_id, external_event_id)
    )
  `);
  await db.query('TRUNCATE hook_events');

  await db.query(INSERT, [1, 'issue-42']);
  console.log('First insert of (hook 1, issue-42): accepted');

  let rejected = false;
  try {
    await db.query(INSERT, [1, 'issue-42']);
  } catch (err) {
    rejected = err.code === '23505';
  }
  console.log(`Second insert, plain INSERT: ${rejected ? 'rejected by the database (error 23505)' : 'ACCEPTED'}`);

  const ignored = await db.query(INSERT_IGNORE, [1, 'issue-42']);
  console.log(`Second insert, ON CONFLICT DO NOTHING: ${ignored.rowCount === 0 ? 'ignored, no error' : 'ACCEPTED'}`);

  await db.query(INSERT, [2, 'issue-42']);
  console.log('Same event id on another hook (hook 2, issue-42): accepted');

  const pool = newPool(10);
  const attempts = await Promise.all(
    Array.from({ length: 10 }, () => pool.query(INSERT_IGNORE, [1, 'issue-43'])),
  );
  await pool.end();
  const stored = attempts.reduce((sum, r) => sum + r.rowCount, 0);
  console.log(`10 simultaneous inserts of (hook 1, issue-43): ${stored} stored`);

  const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM hook_events');
  console.log(`Rows in hook_events: ${n} (expected 3)`);
  await db.end();

  const ok = rejected && ignored.rowCount === 0 && stored === 1 && n === 3;
  return result(
    3, 'Same external event id inserted twice',
    ok ? 'OK' : 'FAIL', ok ? 'database' : 'nobody',
    `duplicate rejected (23505) or ignored (ON CONFLICT), ${stored}/10 simultaneous inserts stored, ${n} rows; UNIQUE constraint`,
  );
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
