# Spike: persistence (PostgreSQL, with MongoDB as a comparison)

> 🇫🇷 [SPIKE.fr.md](SPIKE.fr.md)

- Author(s): David
- Date / timebox: 2026-11-30. **Not run as a strict 40-minute timebox** (see "AI" below): the evening went into the Docker setup and the test harness, then the step code was written in one go. _Time actually spent: to fill._
- Steps reached (1..n): _to fill after the first full run of `./test-db.sh postgresql` and `./test-db.sh mongodb`; the numbers below must come from `results/*.log`, not from memory._

Issue: #13 (PostgreSQL, the layer's favourite). MongoDB is not required by the plan (desk check only); it is run here with the **same scenario and the same data** so that every difference comes from the database.

Stack: PostgreSQL 18 and MongoDB 8 (official Docker images), Node.js 22, drivers `pg` 8 and `mongodb` 6. Exact server versions are printed at the top of each log. Note: ADR-0003 says PostgreSQL 16; the spike ran on 18, to align before the ADR is accepted.

Run it: `cp .env.example .env`, then `./test-db.sh postgresql` and `./test-db.sh mongodb`. Each run starts the database, runs the five checks, prints a summary table and a code-size table, saves everything in `results/<database>.log`, and removes containers and volumes.

## What is tested, and why

Storing data is not the question: every database does it. The question is what the database guarantees in the situations AREA will meet, and how much protection code is left to us. For each check the harness records who does the work: **the database alone** (`OK`), or **nobody unless we write it** (`GAP`).

| Step | Check | Situation in AREA | Criterion |
|---|---|---|---|
| 1 | Store workflows of 2 to 7 nodes, query "active workflows whose trigger is X" | The engine runs this query for every hook poll | P4 (weight 2) |
| 2a | 100 pending events, two concurrent workers | Two workers take the same event: the reaction runs twice (two mails sent) | P2 (weight 3) |
| 2b | A worker dies while holding an event | The event must come back, not be lost or stuck | P2 (weight 3) |
| 3 | Same `(hook_id, external_event_id)` inserted twice, then 10 times at once | The server restarts, polls GitHub again and sees the same issue | P2 (weight 3) |
| 4 | Backup, wipe, restore, compare row and index counts | Data lost beyond what the volume can recover (volume deleted, disk lost, bad migration) | P6 (weight 2) |
| 5 (bonus) | Delete a user who owns OAuth tokens and workflows | Tokens of a deleted account must not stay in the database | P1 (weight 3) |

Steps 1 to 4 are the layer's steps from `spikes/README.md`. Step 5 is an addition: P1 has weight 3 and no step of its own.

## Relational or document: what the difference means for us

- **Relational (PostgreSQL)**: the shape is declared first (`CREATE TABLE`), rows point to each other with foreign keys, and the database enforces the rules itself: uniqueness, references, all-or-nothing transactions. The cost is paid up front (schema, then migrations for every change).
- **Document (MongoDB)**: a document is stored as it is, with no schema to declare, which fits a workflow (a tree of nodes of variable size). Rules that span several documents (references, cascades) are not enforced by the database: they become application code.
- **Our data is mostly relational**: users, external identities, OAuth tokens, subscriptions, hooks, executions all point to each other. Only the workflow definition is document-shaped, and PostgreSQL stores that part in a `JSONB` column, queried with `@>`.

## Durability: Docker volumes, the same for both databases

Each database writes its files to a named Docker volume (`postgresql_data` on `/var/lib/postgresql`, `mongodb_data` on `/data/db`, see `compose.yml`). The data therefore lives outside the container:

- If the container crashes, is restarted or is recreated (`docker compose up` after a failure, a new image version), the database starts again on the same volume and finds its data. Both engines also replay their own journal at startup (WAL for PostgreSQL, WiredTiger journal for MongoDB), so a write that was acknowledged before the crash is not lost.
- This works the same way for PostgreSQL and MongoDB. It is **not a criterion that separates them**; it is a property of the deployment we will use for either.
- A volume does not replace a backup. It does not protect against `docker compose down -v`, a lost or full disk, a bad migration, or data deleted by mistake: the volume keeps exactly what the database wrote, including the mistake. That is why step 4 (backup and restore) stays a separate check.

Not measured by the harness: `test-db.sh` ends with `docker compose down -v` so that every run starts from an empty database. To check recovery by hand: start a database, run step 1, `docker compose kill <database>`, `docker compose up -d --wait <database>`, then run `node <database>/count.js` in the runner and compare.

## Results

_To fill from `results/postgresql.log` and `results/mongodb.log` (paste the two SUMMARY tables and the two CODE SIZE tables). Nothing in this section may be written before the runs._

| Step | Check | PostgreSQL | MongoDB |
|---|---|---|---|
| 1 | Query by trigger | | |
| 2a | No event processed twice | | |
| 2b | Worker dies while holding an event | | |
| 3 | Duplicate external event id | | |
| 4 | Backup and restore | | |
| 5 | Account deletion, no orphans | | |

Distance (PostgreSQL, steps 3×2, 2, 4 → max 4): _to fill_.

### What the code already shows (true before any run)

These are facts about the code that had to be written, not measurements:

- **Step 1**: the query is one line on both sides (`nodes @> $1::jsonb` against `$elemMatch`). PostgreSQL needs a `CREATE TABLE` first; MongoDB needs nothing.
- **Step 2a**: both have an atomic way to claim an event: `SELECT ... FOR UPDATE SKIP LOCKED` inside a transaction, or `findOneAndUpdate` from `pending` to `processing`.
- **Step 2b**: in PostgreSQL the claim is a row lock tied to the connection, so it disappears when the worker dies. In MongoDB the claim is a field value: it stays until someone changes it, so a lease (`claimed_at` plus a timeout) and a reaper job are ours to write. The harness does not write them; it counts the stuck event.
- **Step 3**: one line on both sides (a `UNIQUE` constraint, a unique index). In MongoDB, forgetting the index means duplicates are accepted silently.
- **Step 5**: `ON DELETE CASCADE` in PostgreSQL; two extra deletes in our code in MongoDB, not atomic on a standalone server (multi-document transactions need a replica set).

## Where we were when time ran out

_To fill._

## What consumed the most minutes

_To fill from memory of the session. Candidates: Docker Compose setup (volumes, healthchecks, the long-running `runner` container), understanding what the tests should prove._

## What we would need to go further

- **Do not hold a transaction during an external call.** Step 2 keeps the transaction open while the event is "processed". A real reaction calls an external API, which can take seconds: the usual design is to claim with a short transaction and a lease, even in PostgreSQL. To decide in the hook deduplication ADR.
- **Retries and dead letters (ENG-RETRY)**: not covered here.
- **Redis queue in front of the database (proposal)**: a queue hands each event to one worker, which would remove the step 2a difference between the two databases. It does not replace step 3 (the same event enqueued twice is processed twice), and it adds a service to run, back up and monitor, where ADR-0003 says "no broker needed". Not tested; it needs its own ADR.
- **Migrations**: the spike creates tables with `CREATE TABLE IF NOT EXISTS`; the MVP needs a migration tool.
- **Folder name**: the plan expects `spikes/db-postgresql/`; this spike lives in `spikes/db/` because it runs two databases. To align with `docs/plan/tech-selection-persistence.md` and `DISTANCE.md`.

## Security observations (auth libs, validation, defaults, known CVEs)

- **Defaults differ** (documented behaviour of the official images, _to confirm by hand_): the PostgreSQL image refuses to start without `POSTGRES_PASSWORD`; the MongoDB image starts **without authentication** when no root credentials are given.
- No port is published to the host: the databases are reachable only from the Compose network.
- Credentials come from `.env` (ignored by git); `.env.example` holds placeholders only.
- All SQL uses parameters (`$1`, `$2`), no string concatenation with data.
- `JSONB` content and MongoDB documents are not validated by the database: a typo such as `actve` is stored without error on both sides. The server validator is the only guard (accepted cost in ADR-0003).
- Not done: TLS between server and database, roles with limited rights, encryption of OAuth tokens at rest (SEC-CRYPTO), CVE review of the two images.

## AI (proposed, see below)

- Level of help: **high**. The human built the Compose file and the launcher step by step with explanations, then read step 1 line by line. The code of steps 2 to 5, the final launcher and the first draft of this file were written by the AI in one go and still have to be read and explained by the human before the steps count (AI rule 3).
- Rules not followed: the timebox (rule 4), the starting prompt (rule 2), and the scope (two databases instead of the favourite only).
- What the AI did well: _to fill after the runs._
- Where it was wrong or invented an API: _to fill after the runs (first-run errors go here)._ Known so far: it first proposed a branch name that did not follow the team convention, and assumed the PostgreSQL spike belonged to someone else from an outdated plan.

## Verdict (1 line)

_Written by the human, after the runs._
