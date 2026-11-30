// Step 5 (PostgreSQL, bonus): deleting an account leaves no orphan tokens or workflows.

const { newClient } = require('./db');
const { result } = require('../lib');

async function main() {
  const db = newClient();
  await db.connect();

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id    SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS oauth_tokens (
      id      SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      service TEXT NOT NULL
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS user_workflows (
      id      SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
      name    TEXT NOT NULL
    )
  `);
  await db.query('TRUNCATE users, oauth_tokens, user_workflows');

  const addUser = async (email, services, workflows) => {
    const { rows: [{ id }] } = await db.query('INSERT INTO users (email) VALUES ($1) RETURNING id', [email]);
    for (const s of services) await db.query('INSERT INTO oauth_tokens (user_id, service) VALUES ($1, $2)', [id, s]);
    for (const w of workflows) await db.query('INSERT INTO user_workflows (user_id, name) VALUES ($1, $2)', [id, w]);
    return id;
  };
  const alice = await addUser('alice@example.com', ['github', 'gmail'], ['issue to mail', 'mail to discord']);
  const bob = await addUser('bob@example.com', ['github'], ['issue to trello']);
  console.log('Alice: 2 tokens, 2 workflows. Bob: 1 token, 1 workflow.');

  let refused = false;
  try {
    await db.query('INSERT INTO oauth_tokens (user_id, service) VALUES ($1, $2)', [9999, 'github']);
  } catch (err) {
    refused = err.code === '23503';
  }
  console.log(`Token for a user that does not exist: ${refused ? 'refused by the database (error 23503)' : 'ACCEPTED'}`);

  await db.query('DELETE FROM users WHERE id = $1', [alice]);
  console.log('Alice deleted with one DELETE on users');

  const leftOf = async (userId) => {
    const { rows: [r] } = await db.query(
      `SELECT (SELECT count(*) FROM oauth_tokens WHERE user_id = $1)::int AS tokens,
              (SELECT count(*) FROM user_workflows WHERE user_id = $1)::int AS workflows`,
      [userId],
    );
    return r;
  };
  const orphans = await leftOf(alice);
  const kept = await leftOf(bob);
  console.log(`Alice's rows left: ${orphans.tokens} tokens, ${orphans.workflows} workflows`);
  console.log(`Bob's rows kept: ${kept.tokens} token, ${kept.workflows} workflow`);
  await db.end();

  const ok = refused && orphans.tokens + orphans.workflows === 0 && kept.tokens === 1 && kept.workflows === 1;
  return result(
    5, 'Account deletion leaves no orphan data',
    ok ? 'OK' : 'FAIL', ok ? 'database' : 'nobody',
    `${orphans.tokens + orphans.workflows} orphans after one DELETE, token for unknown user refused; FOREIGN KEY ... ON DELETE CASCADE`,
  );
}

main()
  .then((ok) => { process.exitCode = ok ? 0 : 1; })
  .catch((err) => { console.error(err); process.exitCode = 1; });
