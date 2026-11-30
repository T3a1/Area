# Spike: MongoDB

> 🇫🇷 [SPIKE.fr.md](SPIKE.fr.md)

- Author(s): David
- Date / timebox: 2026-11-30. **Not a 40-minute spike**: MongoDB is scored by desk check in the plan (#32). It was run as a comparison for the PostgreSQL spike (#13), with the same harness, scenario and data, so that every difference comes from the database.
- Steps reached (1..n): **1, 2, 3, 4** reached, with **two gaps**: 2b (a dead worker leaves its event stuck) and bonus step 5 (account deletion leaves orphans).

Versions: MongoDB 8 (official `mongo:8` image, standalone), Node.js 22, driver `mongodb` 6. The exact server version is printed at the top of `results/mongodb.log`.

Favourite and full rationale: [`../db-postgresql/SPIKE.md`](../db-postgresql/SPIKE.md).

## How to run

```bash
cd spikes/db-mongodb
cp .env.example .env
./test-db.sh
```

Same harness as `spikes/db-postgresql/`: starts MongoDB and a Node.js runner with Docker Compose, runs the five checks, prints the summary and code-size tables, saves everything in `results/mongodb.log`, then removes the containers and volumes.

## Where we were when time ran out

`OK` = the database does it alone. `GAP` = it does not; "Done by" says who has to.

| Step | Status | Done by | Detail |
|---|---|---|---|
| 1 | OK | database | 4 workflows of 2 to 7 nodes, found with `$elemMatch`; no schema to declare |
| 2a | OK | database | 100 processings for 100 events, 0 duplicates; atomic `findOneAndUpdate` from `pending` to `processing` |
| 2b | **GAP** | nobody | 1 event stuck in `processing` forever: the claim is a field value, not a lock. A lease (`claimed_at` + timeout) and a reaper job would be ours to write |
| 3 | OK | database | duplicate rejected (`11000`) or ignored (upsert); 1 of 10 simultaneous inserts stored; unique index. Forgetting the index means duplicates are accepted silently |
| 4 | OK | database | identical counts after restore; `mongodump` / `mongorestore`, one command each |
| 5 | **GAP** | our code | 4 orphans after deleting the user; a token for an unknown user is accepted. Fixed by 2 extra deletes of ours, not atomic on a standalone server (multi-document transactions need a replica set) |

Code size (lines, blanks and comments excluded): `db.js` 7, step 1: 21, step 2: 75, step 3: 43, step 4: 23, step 5: 60. Less code than PostgreSQL for the checks, but the two gaps are code we do not have yet.

## What consumed the most minutes

Shared with the PostgreSQL spike: the Docker Compose setup and defining what each check must prove.

## What we would need to go further

- A lease and a reaper for step 2b, and their own tests.
- A replica set to get multi-document transactions (step 5 atomic), which adds a service to run and monitor.
- Every rule that spans documents (references, cascades) as application code.

## Security observations (auth libs, validation, defaults, known CVEs)

- The official image starts **without authentication** when no root credentials are given (documented behaviour, to confirm by hand). The spike sets `MONGO_INITDB_ROOT_USERNAME` / `PASSWORD`.
- No port published to the host; credentials from `.env` (ignored by git).
- Documents are not validated by the database (no schema validator set): a typo such as `actve` is stored without error.
- Not done: TLS, roles with limited rights, CVE review of the image.

## AI (proposed, see below)

- Level of help: **high**, same as the PostgreSQL spike: the AI wrote the MongoDB step code in one go, reviewed by David afterwards.
- What the AI did well: a symmetric harness, so both databases answer the same questions.
- Where it was wrong or invented an API: no invented API seen in the runs.

## Verdict (1 line)

MongoDB not retained: it passes the core steps but leaves two gaps (stuck events, orphan tokens) that we would have to code ourselves, where PostgreSQL guarantees them.
