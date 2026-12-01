// Step 2 (PostgreSQL): two concurrent workers never process the same event, then one worker dies while holding an event.

const { newClient } = require('./db');
const { sleep, result } = require('../lib');

const EVENTS = 100;
const CLAIM = `
  SELECT id FROM events
  WHERE status = 'pending'
  ORDER BY id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
`;
const COUNT_CLAIMABLE = `
  SELECT count(*)::int AS n
  FROM (SELECT id FROM events WHERE status = 'pending' FOR UPDATE SKIP LOCKED) AS claimable
`;

async function worker(name) {
  const db = newClient();
  await db.connect();
  let processed = 0;
  for (;;) {
    await db.query('BEGIN');
    const { rows } = await db.query(CLAIM);
    if (rows.length === 0) {
      await db.query('COMMIT');
      break;
    }
    const id = rows[0].id;
    await sleep(1 + Math.random() * 4);
    await db.query('INSERT INTO processing_log (event_id, worker) VALUES ($1, $2)', [id, name]);
    await db.query("UPDATE events SET status = 'done' WHERE id = $1", [id]);
    await db.query('COMMIT');
    processed += 1;
  }
  await db.end();
  return processed;
}

async function main() {
  const admin = newClient();
  await admin.connect();

  await admin.query(`
    CREATE TABLE IF NOT EXISTS events (
      id     INT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'pending'
    )
  `);
  await admin.query(`
    CREATE TABLE IF NOT EXISTS processing_log (
      id       SERIAL PRIMARY KEY,
      event_id INT NOT NULL,
      worker   TEXT NOT NULL
    )
  `);
  await admin.query('TRUNCATE events, processing_log');
  await admin.query('INSERT INTO events (id) SELECT generate_series(1, $1::int)', [EVENTS]);
  console.log(`${EVENTS} pending events inserted`);

  const [a, b] = await Promise.all([worker('A'), worker('B')]);
  const { rows: [log] } = await admin.query(
    'SELECT count(*)::int AS total, count(DISTINCT event_id)::int AS distinct_events FROM processing_log',
  );
  const duplicates = log.total - log.distinct_events;
  console.log(`Worker A processed ${a}, worker B processed ${b}`);
  console.log(`Processings: ${log.total}, distinct events: ${log.distinct_events}, duplicates: ${duplicates}`);
  const okA = log.total === EVENTS && duplicates === 0;
  result(
    '2a', 'Two workers, no event processed twice',
    okA ? 'OK' : 'FAIL', okA ? 'database' : 'nobody',
    `${log.total} processings for ${EVENTS} events, ${duplicates} duplicates (A=${a}, B=${b}); FOR UPDATE SKIP LOCKED`,
  );

  await admin.query('INSERT INTO events (id) VALUES ($1)', [EVENTS + 1]);
  const crashing = newClient();
  await crashing.connect();
  await crashing.query('BEGIN');
  await crashing.query(CLAIM);
  const { rows: [held] } = await admin.query(COUNT_CLAIMABLE);
  console.log(`While the worker holds the event, claimable by others: ${held.n}`);
  await crashing.end();

  let after = { n: 0 };
  for (let i = 0; i < 20 && after.n === 0; i += 1) {
    await sleep(100);
    ({ rows: [after] } = await admin.query(COUNT_CLAIMABLE));
  }
  console.log(`After the worker died, claimable again: ${after.n}`);
  const okB = held.n === 0 && after.n === 1;
  result(
    '2b', 'Worker dies while holding an event',
    okB ? 'OK' : 'FAIL', okB ? 'database' : 'nobody',
    okB
      ? 'lock released with the connection, event claimable again with no code of ours'
      : `held=${held.n} (expected 0), after=${after.n} (expected 1)`,
  );

  await admin.end();
  return okA && okB;
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
