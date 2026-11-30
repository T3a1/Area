// Prints the content of the PostgreSQL database on one line; step 4 compares it before and after restore.

const { newClient } = require('./db');

const TABLES = ['workflows', 'events', 'processing_log', 'hook_events'];

async function main() {
  const db = newClient();
  await db.connect();
  const parts = [];
  for (const table of TABLES) {
    const { rows: [{ exists }] } = await db.query('SELECT to_regclass($1) IS NOT NULL AS exists', [`public.${table}`]);
    if (!exists) {
      parts.push(`${table}=missing`);
    } else {
      const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM ${table}`);
      parts.push(`${table}=${n}`);
    }
  }
  const { rows: [{ n }] } = await db.query("SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = 'public'");
  parts.push(`indexes=${n}`);
  await db.end();
  console.log(parts.join(' '));
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
