// Step 2 (MongoDB): two concurrent workers never process the same event, then one worker dies while holding an event.

const { newClient, DB_NAME } = require('./db');
const { sleep, result } = require('../lib');

const EVENTS = 100;

async function worker(name) {
  const client = newClient();
  await client.connect();
  const db = client.db(DB_NAME);
  let processed = 0;
  for (;;) {
    const event = await db.collection('events').findOneAndUpdate(
      { status: 'pending' },
      { $set: { status: 'processing', worker: name } },
      { sort: { _id: 1 } },
    );
    if (!event) break;
    await sleep(1 + Math.random() * 4);
    await db.collection('processing_log').insertOne({ event_id: event._id, worker: name });
    await db.collection('events').updateOne({ _id: event._id }, { $set: { status: 'done' } });
    processed += 1;
  }
  await client.close();
  return processed;
}

async function main() {
  const admin = newClient();
  await admin.connect();
  const db = admin.db(DB_NAME);
  const events = db.collection('events');
  const log = db.collection('processing_log');

  await events.deleteMany({});
  await log.deleteMany({});
  const docs = [];
  for (let i = 1; i <= EVENTS; i += 1) docs.push({ _id: i, status: 'pending' });
  await events.insertMany(docs);
  console.log(`${EVENTS} pending events inserted`);

  const [a, b] = await Promise.all([worker('A'), worker('B')]);
  const total = await log.countDocuments();
  const distinctEvents = (await log.distinct('event_id')).length;
  const duplicates = total - distinctEvents;
  console.log(`Worker A processed ${a}, worker B processed ${b}`);
  console.log(`Processings: ${total}, distinct events: ${distinctEvents}, duplicates: ${duplicates}`);
  const okA = total === EVENTS && duplicates === 0;
  result(
    '2a', 'Two workers, no event processed twice',
    okA ? 'OK' : 'FAIL', okA ? 'database' : 'nobody',
    `${total} processings for ${EVENTS} events, ${duplicates} duplicates (A=${a}, B=${b}); atomic findOneAndUpdate`,
  );

  await events.insertOne({ _id: EVENTS + 1, status: 'pending' });
  const crashing = newClient();
  await crashing.connect();
  await crashing.db(DB_NAME).collection('events').findOneAndUpdate(
    { status: 'pending' },
    { $set: { status: 'processing', worker: 'crashing' } },
  );
  const held = await events.countDocuments({ status: 'pending' });
  console.log(`While the worker holds the event, claimable by others: ${held}`);
  await crashing.close();

  await sleep(2000);
  const after = await events.countDocuments({ status: 'pending' });
  const stuck = await events.countDocuments({ status: 'processing' });
  console.log(`After the worker died, claimable again: ${after}, stuck in "processing": ${stuck}`);
  const recovered = after === 1 && stuck === 0;
  result(
    '2b', 'Worker dies while holding an event',
    recovered ? 'OK' : 'GAP', recovered ? 'database' : 'nobody',
    recovered
      ? 'event claimable again with no code of ours'
      : `${stuck} event stuck in "processing" forever; a lease (claimed_at + timeout) and a reaper must be written by us`,
  );

  await admin.close();
  return okA;
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
