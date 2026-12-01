// Step 3 (MongoDB): the same external event id inserted twice is rejected or ignored.

const { newClient, DB_NAME } = require('./db');
const { result } = require('../lib');

async function main() {
  const client = newClient();
  await client.connect();
  const hookEvents = client.db(DB_NAME).collection('hook_events');

  await hookEvents.deleteMany({});
  await hookEvents.createIndex({ hook_id: 1, external_event_id: 1 }, { unique: true });

  await hookEvents.insertOne({ hook_id: 1, external_event_id: 'issue-42' });
  console.log('First insert of (hook 1, issue-42): accepted');

  let rejected = false;
  try {
    await hookEvents.insertOne({ hook_id: 1, external_event_id: 'issue-42' });
  } catch (err) {
    rejected = err.code === 11000;
  }
  console.log(`Second insert, plain insertOne: ${rejected ? 'rejected by the database (error 11000)' : 'ACCEPTED'}`);

  const ignored = await hookEvents.updateOne(
    { hook_id: 1, external_event_id: 'issue-42' },
    { $setOnInsert: { hook_id: 1, external_event_id: 'issue-42' } },
    { upsert: true },
  );
  console.log(`Second insert, upsert with $setOnInsert: ${ignored.upsertedCount === 0 ? 'ignored, no error' : 'ACCEPTED'}`);

  await hookEvents.insertOne({ hook_id: 2, external_event_id: 'issue-42' });
  console.log('Same event id on another hook (hook 2, issue-42): accepted');

  const attempts = await Promise.allSettled(
    Array.from({ length: 10 }, () => hookEvents.insertOne({ hook_id: 1, external_event_id: 'issue-43' })),
  );
  const stored = attempts.filter((a) => a.status === 'fulfilled').length;
  console.log(`10 simultaneous inserts of (hook 1, issue-43): ${stored} stored`);

  const n = await hookEvents.countDocuments();
  console.log(`Documents in hook_events: ${n} (expected 3)`);
  await client.close();

  const ok = rejected && ignored.upsertedCount === 0 && stored === 1 && n === 3;
  return result(
    3, 'Same external event id inserted twice',
    ok ? 'OK' : 'FAIL', ok ? 'database' : 'nobody',
    `duplicate rejected (11000) or ignored (upsert), ${stored}/10 simultaneous inserts stored, ${n} documents; unique index`,
  );
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
