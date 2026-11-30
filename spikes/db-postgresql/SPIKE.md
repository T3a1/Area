# Spike: PostgreSQL

> 🇫🇷 [SPIKE.fr.md](SPIKE.fr.md)

- Author(s): David
- Date / timebox: 2026-11-30. **Not run as a strict 40-minute timebox**: the evening went into the Docker setup and the test harness, then the step code was written in one go (see "AI").
- Steps reached (1..n): **1, 2, 3, 4**, plus bonus step 5 (all "In the 40 min" steps: 3, 2, 4). Distance: **4 / 4**.

Versions: PostgreSQL 18 (official `postgres:18` image), Node.js 22, driver `pg` 8. The exact server version is printed at the top of `results/postgresql.log`. ADR-0003 says PostgreSQL 16; the spike ran on 18.

MongoDB was run with the same scenario and the same data as a comparison: see [`../db-mongodb/SPIKE.md`](../db-mongodb/SPIKE.md) (#14).

## How to run

```bash
cd spikes/db-postgresql
cp .env.example .env
./test-db.sh
```

The script starts PostgreSQL and a Node.js runner with Docker Compose, runs the five checks, prints a summary table and a code-size table, saves everything in `results/postgresql.log`, then removes the containers and volumes. No port is published to the host.

## What is tested, and why

Storing data is not the question: every database does it. The question is what the database guarantees in the situations AREA will meet, and how much protection code is left to us. For each check the harness records who does the work: **the database alone** (`OK`), or **nobody unless we write it** (`GAP`).

| Step | Check | Situation in AREA | Criterion |
|---|---|---|---|
| 1 | Store workflows of 2 to 7 nodes, query "active workflows whose trigger is X" | The engine runs this query for every hook poll | P4 (2) |
| 2a | 100 pending events, two concurrent workers | Two workers take the same event: the reaction runs twice | P2 (3) |
| 2b | A worker dies while holding an event | The event must come back, not be lost or stuck | P2 (3) |
| 3 | Same `(hook_id, external_event_id)` inserted twice, then 10 times at once | The server restarts, polls again and sees the same item | P2 (3) |
| 4 | Backup, wipe, restore, compare row and index counts | Data lost beyond what the volume can recover | P6 (2) |
| 5 (bonus) | Delete a user who owns OAuth tokens and workflows | Tokens of a deleted account must not stay in the database | P1 (3) |

Step 5 is an addition: P1 has weight 3 and no step of its own.

## Where we were when time ran out

All steps pass (`results/postgresql.log`):

| Step | Status | Done by | Detail |
|---|---|---|---|
| 1 | OK | database | 4 workflows of 2 to 7 nodes in a `JSONB` column, found with `nodes @> $1::jsonb` |
| 2a | OK | database | 100 processings for 100 events, 0 duplicates; `SELECT … FOR UPDATE SKIP LOCKED` |
| 2b | OK | database | the row lock is released with the connection: the event is claimable again with no code of ours |
| 3 | OK | database | duplicate rejected (`23505`) or ignored (`ON CONFLICT`); 1 of 10 simultaneous inserts stored; `UNIQUE` constraint |
| 4 | OK | database | identical counts after restore; `pg_dump` / `pg_restore`, one command each |
| 5 | OK | database | 0 orphans after one `DELETE`; a token for an unknown user is refused; `FOREIGN KEY … ON DELETE CASCADE` |

Code size (lines, blanks and comments excluded): `db.js` 11, step 1: 37, step 2: 95, step 3: 49, step 4: 22, step 5: 67.

## What consumed the most minutes

- The Docker Compose setup: named volumes, healthchecks, and the long-running `runner` container that executes the steps inside the Compose network.
- Defining what each test must prove (who does the work: the database or our code), so that the result is a guarantee and not only "it stores data".

## What we would need to go further

- **Do not hold a transaction during an external call.** Step 2 keeps the transaction open while the event is "processed". A real reaction calls an external API that can take seconds: claim with a short transaction and a lease, even in PostgreSQL. To decide in the hook deduplication ADR.
- **Retries and dead letters (ENG-RETRY)**: not covered.
- **Migrations**: the spike uses `CREATE TABLE IF NOT EXISTS`; the MVP needs a migration tool.
- **Durability**: data lives in a named Docker volume and survives a container restart (WAL replay). A volume does not replace a backup (`docker compose down -v`, lost disk, bad migration): step 4 stays a separate check. Recovery after `docker compose kill` was not measured by the harness, which ends with `down -v`.

## Security observations (auth libs, validation, defaults, known CVEs)

- The official image refuses to start without `POSTGRES_PASSWORD` (documented behaviour, to confirm by hand).
- No port published to the host: the database is reachable only from the Compose network.
- Credentials come from `.env` (ignored by git); `.env.example` holds placeholders only.
- All SQL uses parameters (`$1`, `$2`), no string concatenation with data.
- `JSONB` content is not validated by the database: a typo such as `actve` is stored without error. The server validator is the only guard (accepted cost in ADR-0003).
- Not done: TLS between server and database, roles with limited rights, encryption of OAuth tokens at rest (SEC-CRYPTO), CVE review of the image.

## AI (proposed, see below)

- Level of help: **high**. David built the Compose file and the launcher step by step with explanations, then read step 1 line by line. The code of steps 2 to 5 and the final launcher were written by the AI in one go and are being reviewed by David (AI rule 3).
- Rules not followed: the 40-minute timebox (rule 4), the common starting prompt (rule 2), and the scope (MongoDB run as well, in its own folder).
- What the AI did well: a harness that runs the same scenario on both databases and states who does the work (database or our code), so the comparison is measured, not argued.
- Where it was wrong or invented an API: no invented API seen in the runs. It first proposed a branch name that did not follow the team convention, and assumed the PostgreSQL spike belonged to someone else from an outdated plan.

## Verdict (1 line)

PostgreSQL confirmed: deduplication, concurrent workers, crash recovery, backup and cascade deletion are all guaranteed by the database, with no protection code of ours.
