# Technology selection: persistence

> 🇫🇷 [tech-selection-persistence.fr.md](tech-selection-persistence.fr.md) · Status: **Decided 30/11: PostgreSQL (ADR-0003 accepted)** · Owner: Léandre (with David for security and backups)

## 1. Need

What we store and what it implies:

| Data | Shape | Constraint |
|---|---|---|
| Users, local credentials (password hashes), external identities (OIDC `sub` + issuer) | Relational, strongly linked | Unique constraints, cascade on account deletion |
| Service subscriptions and **delegated OAuth tokens** | Relational + secret | Must be encrypted at rest (SEC-CRYPTO), never logged |
| Workflow definitions (variable number of nodes, one optional condition, key-path mappings) | Tree/graph, semi-structured | Validated on save, versioned, queried by trigger type |
| Hook state and **seen external events** | Append-heavy | **Deduplication**: the same occurrence must never trigger twice |
| Runs and node executions (inputs, outputs, outcome) | Append-only | Queried for history, monitoring, retries / dead letters (ENG-RETRY) |

Key insight: the hard part is not storing JSON, it is **concurrency and exactly-once-ish processing** (hooks polling in parallel, retries without duplicate side effects).

## 2. Candidates

| Candidate | Why it is on the list |
|---|---|
| **PostgreSQL** | Relational integrity + `JSONB` for workflow definitions; `SELECT … FOR UPDATE SKIP LOCKED` lets the database act as a simple job queue; unique indexes for deduplication; `pg_dump` / `pg_restore`. |
| **MongoDB** | Document model maps naturally to workflow definitions; flexible schema; popular in Node.js projects. |
| **MySQL / MariaDB** | Mature relational database, JSON column type, `SKIP LOCKED` since MySQL 8. |

Redis is not a primary store candidate: it may be added later as a cache or queue (ENG-ASYNC not selected).

## 3. Criteria and weights

Weights: **3** = could make the project fail, **2** = significant cost or risk, **1** = nice to have.

Rules: every candidate of a layer is scored on the same criteria. Each measure says where the evidence comes from: **Spike step n** = a target of the layer in [`spikes/README.md`](../../spikes/README.md#targets-per-layer), reached within the timebox; **Desk check** = a check outside the timebox (documentation, release notes, CVE history), done the same way for every candidate.

| # | Criterion | Weight | Measure |
|---|---|---|---|
| P1 | Integrity: transactions, foreign keys, unique constraints | 3 | Spike step 3: unique constraint rejects the duplicate; desk check: foreign keys with cascade delete, transactions |
| P2 | Concurrency primitives for hooks / dedup / retries | 3 | Spike steps 2–3: two workers, duplicate event insert |
| P3 | Security (roles, TLS, auth, encryption options, CVE track record) | 3 | Desk check: default configuration of the official image |
| P4 | Storage of variable-shape workflow definitions | 2 | Spike step 1 |
| P5 | Driver / ORM support with the back-end (TypeScript) | 2 | Desk check: Prisma/Drizzle/TypeORM support |
| P6 | Backup and restore tooling | 2 | Spike step 4 |
| P7 | Docker operations simplicity | 1 | Desk check: official image, healthcheck |

## 4. Comparison (provisional)

| Criterion (weight) | PostgreSQL | MongoDB | MySQL/MariaDB |
|---|---|---|---|
| P1 Integrity (3) | 5 | 3 | 5 |
| P2 Concurrency (3) | 5 | 3 | 4 |
| P3 Security (3) | 5 | 4 | 4 |
| P4 Variable shapes (2) | 4 | 5 | 3 |
| P5 ORM support (2) | 5 | 4 | 4 |
| P6 Backup/restore (2) | 5 | 4 | 4 |
| P7 Docker (1) | 5 | 5 | 5 |
| **Weighted total (max 80)** | **78** | **61** | **66** |

## 5. Practical evidence

One 40-minute spike per layer, on the favourite only (see [`spikes/README.md`](../../spikes/README.md#spikes)). MongoDB was also run with the same harness, scenario and data as a comparison; MySQL is scored by desk check only.

| Spike | Folder | Steps reached | Notes |
|---|---|---|---|
| PostgreSQL | `spikes/db-postgresql/` | 1, 2, 3, 4 + bonus 5; distance 4 / 4 | Every check guaranteed by the database: `UNIQUE`, `SKIP LOCKED`, lock released when a worker dies, `pg_dump`/`pg_restore`, `ON DELETE CASCADE`. See [`SPIKE.md`](../../spikes/db-postgresql/SPIKE.md). |
| MongoDB | `spikes/db-mongodb/` | 1, 2, 3, 4 with 2 gaps (2b, bonus 5) | Comparison run. A dead worker leaves its event stuck (lease + reaper to write); account deletion leaves orphan tokens (our code, not atomic without a replica set). See [`SPIKE.md`](../../spikes/db-mongodb/SPIKE.md). |
| MySQL | n/a | _not spiked: desk check only_ | |

## 6. Decision

**PostgreSQL 18**, with workflow definitions in `JSONB` (validated by the server before saving) and everything else relational.

Why: our data is mostly relational and our hardest problem (deduplicating events, picking work concurrently, retries) is solved by database primitives (`UNIQUE (hook_id, external_event_id)`, `SKIP LOCKED`, transactions), which removes the need for a broker.

Accepted costs:
- Schema migrations are required for every change: slower iteration than MongoDB; mitigated by an ORM with migration tooling.
- `JSONB` content is not constrained by the database: the server validator is the only guard; mitigated by save-time validation tests.
- Using the database as a queue does not scale to very high throughput: acceptable for our load; ENG-ASYNC could replace it later.

See ADR [0003](../adr/0003-persistence.md).
