// Step 1 (PostgreSQL): store workflows of variable size and query the active ones by trigger.

const { Client } = require('pg');
const { TRIGGER, WORKFLOWS, check } = require('../workflows.fixture');

const client = new Client({
  host: 'postgresql',
  port: 5432,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
});

async function main() {
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS workflows (
      id     SERIAL PRIMARY KEY,
      name   TEXT NOT NULL,
      active BOOLEAN NOT NULL,
      nodes  JSONB NOT NULL
    )
  `);

  await client.query('TRUNCATE workflows');

  for (const w of WORKFLOWS) {
    await client.query(
      'INSERT INTO workflows (name, active, nodes) VALUES ($1, $2, $3::jsonb)',
      [w.name, w.active, JSON.stringify(w.nodes)],
    );
  }
  console.log(`${WORKFLOWS.length} workflows inserted`);

  const { rows } = await client.query(
    'SELECT name FROM workflows WHERE active AND nodes @> $1::jsonb',
    [JSON.stringify([TRIGGER])],
  );

  return check(rows.map((r) => r.name));
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => client.end());
