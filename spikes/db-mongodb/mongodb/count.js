// Prints the content of the MongoDB database on one line; step 4 compares it before and after restore.

const { newClient, DB_NAME } = require('./db');

const COLLECTIONS = ['workflows', 'events', 'processing_log', 'hook_events'];

async function main() {
  const client = newClient();
  await client.connect();
  const db = client.db(DB_NAME);
  const existing = (await db.listCollections().toArray()).map((c) => c.name);
  const parts = [];
  let indexes = 0;
  for (const name of COLLECTIONS) {
    if (!existing.includes(name)) {
      parts.push(`${name}=missing`);
    } else {
      parts.push(`${name}=${await db.collection(name).countDocuments()}`);
      indexes += (await db.collection(name).listIndexes().toArray()).length;
    }
  }
  parts.push(`indexes=${indexes}`);
  await client.close();
  console.log(parts.join(' '));
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
