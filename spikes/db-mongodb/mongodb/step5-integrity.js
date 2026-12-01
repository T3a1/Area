// Step 5 (MongoDB, bonus): deleting an account leaves no orphan tokens or workflows.

const { newClient, DB_NAME } = require('./db');
const { result } = require('../lib');

async function main() {
  const client = newClient();
  await client.connect();
  const db = client.db(DB_NAME);
  const users = db.collection('users');
  const tokens = db.collection('oauth_tokens');
  const workflows = db.collection('user_workflows');

  await users.deleteMany({});
  await tokens.deleteMany({});
  await workflows.deleteMany({});

  const addUser = async (id, email, services, names) => {
    await users.insertOne({ _id: id, email });
    await tokens.insertMany(services.map((service) => ({ user_id: id, service })));
    await workflows.insertMany(names.map((name) => ({ user_id: id, name })));
  };
  await addUser(1, 'alice@example.com', ['github', 'gmail'], ['issue to mail', 'mail to discord']);
  await addUser(2, 'bob@example.com', ['github'], ['issue to trello']);
  console.log('Alice: 2 tokens, 2 workflows. Bob: 1 token, 1 workflow.');

  let refused = false;
  try {
    await tokens.insertOne({ user_id: 9999, service: 'github' });
  } catch (err) {
    refused = true;
  }
  console.log(`Token for a user that does not exist: ${refused ? 'refused by the database' : 'ACCEPTED (no foreign keys)'}`);
  await tokens.deleteMany({ user_id: 9999 });

  await users.deleteOne({ _id: 1 });
  console.log('Alice deleted with one deleteOne on users');

  const leftOf = async (userId) => ({
    tokens: await tokens.countDocuments({ user_id: userId }),
    workflows: await workflows.countDocuments({ user_id: userId }),
  });
  const orphans = await leftOf(1);
  console.log(`Alice's documents left: ${orphans.tokens} tokens, ${orphans.workflows} workflows`);
  const orphanCount = orphans.tokens + orphans.workflows;

  await tokens.deleteMany({ user_id: 1 });
  await workflows.deleteMany({ user_id: 1 });
  const afterCleanup = await leftOf(1);
  const kept = await leftOf(2);
  console.log(`After 2 extra deletes written by us: ${afterCleanup.tokens + afterCleanup.workflows} left`);
  console.log(`Bob's documents kept: ${kept.tokens} token, ${kept.workflows} workflow`);
  await client.close();

  const cleaned = afterCleanup.tokens + afterCleanup.workflows === 0 && kept.tokens === 1 && kept.workflows === 1;
  if (!cleaned) {
    return result(5, 'Account deletion leaves no orphan data', 'FAIL', 'nobody', 'cleanup did not work');
  }
  if (orphanCount === 0 && refused) {
    return result(5, 'Account deletion leaves no orphan data', 'OK', 'database', 'no orphans after one delete');
  }
  return result(
    5, 'Account deletion leaves no orphan data',
    'GAP', 'our code',
    `${orphanCount} orphans after deleting the user, token for unknown user ${refused ? 'refused' : 'accepted'}; fixed by 2 extra deletes of ours, not atomic without a replica set`,
  );
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
