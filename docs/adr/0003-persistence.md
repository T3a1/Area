# 0003. Persistence

- **Status**: Accepted
- **Date**: 2026-11-30
- **Why this deserves a record**: hook deduplication, retries and token security all rely on what the database guarantees.

## Context
See [tech-selection-persistence.md](../plan/tech-selection-persistence.md). Mostly relational data, variable-shape workflow definitions, concurrent hook processing that must never handle the same event twice.

Evidence: the persistence spike ran the same five checks, with the same data, on PostgreSQL ([`spikes/db-postgresql/`](../../spikes/db-postgresql/SPIKE.md), #13) and MongoDB ([`spikes/db-mongodb/`](../../spikes/db-mongodb/SPIKE.md), #14):

| Check | PostgreSQL | MongoDB |
|---|---|---|
| Query workflows by trigger (`JSONB` / documents) | database | database |
| Two workers never process the same event | database (`SKIP LOCKED`) | database (`findOneAndUpdate`) |
| A dead worker's event comes back | database (lock released with the connection) | **our code** (lease + reaper to write) |
| Duplicate external event id rejected | database (`UNIQUE`) | database (unique index) |
| Backup and restore, one command each | database | database |
| Account deletion leaves no orphan tokens | database (`ON DELETE CASCADE`) | **our code**, not atomic without a replica set |

## Alternatives considered
- **MongoDB**: best fit for storing workflow documents; rejected for this project because users, identities, tokens and runs are relational and our hardest problem is concurrency, where we would rebuild in code what PostgreSQL provides. The spike confirmed it: two of the six checks become application code.
- **MySQL/MariaDB**: close to PostgreSQL; rejected because JSON support and team familiarity with PostgreSQL tooling are weaker. Not spiked (desk check).

## Decision
**PostgreSQL 18** (official `postgres:18` image, the version the spike ran on): relational schema, workflow definitions in `JSONB`, `UNIQUE (hook_id, external_event_id)` for deduplication, `SELECT … FOR UPDATE SKIP LOCKED` for picking work, foreign keys with `ON DELETE CASCADE` for account deletion.

## Consequences
- ➕ No broker needed for hooks and retries (ENG-RETRY explicitly does not require one).
- ➕ `pg_dump`/`pg_restore` simplify backups.
- ➕ Deleting an account removes its OAuth tokens in the same statement.
- ➖ Every schema change needs a migration; accepted, handled by the ORM (library still to choose in its own ADR).
- ➖ The database becomes the queue: throughput limited and a DB outage stops everything; accepted at our scale and made visible by SYS-HEALTH.
- ➖ A worker must not hold its transaction open while calling an external API: claim work with a short transaction and a lease. To be detailed in the hook deduplication ADR.
- ➖ `JSONB` content is not constrained by the database: the server validator is the only guard.
