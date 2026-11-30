// Step 1 (MongoDB): store workflows of variable size and query the active ones by trigger.

const { MongoClient } = require('mongodb');
const { TRIGGER, WORKFLOWS, check } = require('../workflows.fixture');

const user = encodeURIComponent(process.env.MONGO_USER);
const password = encodeURIComponent(process.env.MONGO_PASSWORD);
const client = new MongoClient(`mongodb://${user}:${password}@mongodb:27017`);

async function main() {
  await client.connect();
  const workflows = client.db('spike').collection('workflows');

  await workflows.deleteMany({});
  await workflows.insertMany(WORKFLOWS.map((w) => ({ ...w })));
  console.log(`${WORKFLOWS.length} workflows inserted`);

  const rows = await workflows
    .find({ active: true, nodes: { $elemMatch: TRIGGER } })
    .project({ name: 1, _id: 0 })
    .toArray();

  return check(rows.map((r) => r.name));
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => client.close());
