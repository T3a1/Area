# 0015. Hook polling and event deduplication

- **Status**: Proposed
- **Date**: 2026-12-11
- **Why this deserves a record**: every workflow run starts here; a mistake in this loop either runs a user's reactions twice or silently loses an event, and changing it later means migrating stored cursors and events.

## Context
The MVP services (GitHub, Gmail, Discord, Timer) do not call us: the server must **poll** each workflow's trigger and find what is new since the last time. [ADR-0003](0003-persistence.md) makes PostgreSQL the queue (`UNIQUE (hook_id, external_event_id)`, `FOR UPDATE SKIP LOCKED`), and [ADR-0007](0007-orm-and-job-scheduling.md) chose `@nestjs/schedule` with a short claim and a lease, leaving "the exact columns and lease length" to this record. The schema (M04) already has `hooks` (one per workflow) and `events`.

Forces:
- **Never twice**: a reaction posts a message or sends a mail; running it twice is a visible bug.
- **Never lost**: an event seen by a poll must start its run, even if the server stops in between.
- **Several instances**: `docker compose up --scale server=2`, or one slow tick overlapping the next, must not poll the same hook twice at once.
- **External calls are slow or fail**: a poll must not hold a database transaction or a lock, and one broken service must not stop the others.
- **First poll**: enabling a workflow must not fire every old item of the service.
- Implemented in #71 (scheduler loop) and #72 (polling, cursor, deduplication).

## Alternatives considered
- **Incoming webhooks** (the service pushes to us): no polling latency, but each service needs a public HTTPS URL, a registration call and signature checks, and Timer or Gmail without Pub/Sub have no push at all. Rejected for the MVP; a webhook could later feed the same `events` table, so the deduplication below still holds.
- **A queue library (pg-boss) for the polls**: already rejected for the MVP in ADR-0007; it would keep job state outside our `hooks` and `events` tables.
- **Deduplicate in memory** (set of seen ids per process): lost at restart and not shared between instances. Rejected.
- **Cursor only, no unique key**: simplest, but a crash between "run started" and "cursor saved" replays the event, and services that page by date return the boundary item twice. Rejected: the cursor limits what we ask for, the unique key guarantees what we store.

## Decision
**Each enabled workflow has one hook. A scheduler loop claims due hooks with `FOR UPDATE SKIP LOCKED` and a lease, polls each one outside any transaction from its cursor, stores new events and the new cursor in one transaction where `UNIQUE (hook_id, external_event_id)` drops duplicates, then starts one run per pending event.**

### Hooks
- One row in `hooks` per workflow (`UNIQUE (workflow_id)`). Each tick first inserts the missing hooks of enabled workflows (`ensureHooks`), due at once. A disabled workflow keeps its hook but is never claimed.
- Columns: `next_poll_at` (when it is due), `lease_until` (claimed until), `cursor` (`jsonb`), `last_polled_at`, `last_error`.

### Scheduler loop (`server/src/hooks/`)
- Every `HOOK_POLL_INTERVAL_MS` (default 10 000), one tick; a tick is skipped while the previous one runs.
- **Claim**: one statement takes up to `HOOK_BATCH_SIZE` (default 10) hooks whose workflow is enabled, `next_poll_at <= now()` and lease free or expired, oldest due first, with `FOR UPDATE OF h SKIP LOCKED`, and sets `lease_until = now() + HOOK_LEASE_MS` (default 60 000). The row locks last only for this statement.
- **Poll**: outside any transaction, the hooks of a batch in parallel.
- **Release**: `lease_until = NULL`, `last_polled_at = now()`, `last_error` = the poll error or `NULL`, `next_poll_at = now() + HOOK_POLL_INTERVAL_MS`. A failed poll is retried at the next interval.
- An instance that dies keeps its hooks until their lease expires; then any instance claims them again.
- The three settings are positive integers; an invalid value stops the server at start-up.

### Cursor
- The Action (`ActionNode.poll(params, cursor, context)`) owns its cursor format (last id, date, history id…) and returns `{ events, cursor }`.
- `hooks.cursor` stores `{ "trigger": { service, action, params }, "state": <node cursor> }`. If the workflow's trigger differs from the stored one (compared with object keys sorted, as `jsonb` reorders them), the poll starts again from `null`.
- `null` means first poll: the Action returns no event, only its starting cursor, so old items do not fire.

### Events and deduplication
- In **one transaction**: each event is inserted with `ON CONFLICT ON CONSTRAINT events_hook_id_external_event_id_key DO NOTHING`, then the new cursor is saved. Both move together or not at all.
- Then, outside the transaction, every `pending` event of the hook, oldest first: `processing` (`attempts + 1`) → `WorkflowEngine.run(workflow, { eventId, payload })` → `done`; `failed` with `last_error` if the engine itself throws. A run whose step failed is recorded as a failed run ([ADR-0008](0008-workflow-format.md)); its event is `done`.
- Taking every `pending` event, not only the new ones, runs the events of an earlier poll whose run never started. `runs.event_id` is unique: at most one run per event.

## Consequences
- ➕ Duplicates are stopped by the database, whatever their cause: overlapping polls, a lease that expired during a slow poll, a crash, or a service returning the same item twice.
- ➕ An event is either not stored (the cursor did not move, the next poll asks again) or stored and run; a crash between the two is recovered at the next poll.
- ➕ Several server instances share the work with no coordination other than PostgreSQL.
- ➕ A slow or broken service only delays its own hooks, and its error is visible in `hooks.last_error`.
- ➖ Latency up to `HOOK_POLL_INTERVAL_MS` plus the poll time, and one small query per tick even with no work; accepted at our scale.
- ➖ A workflow disabled then enabled again keeps its cursor, so it fires the events that happened while it was off. Accepted for the MVP; resetting the cursor on enable is a small later change.
- ➖ An event left in `processing` by a crash during its run is not retried: retries, backoff and dead letters belong to ENG-RETRY (F05, F06).
- ➖ A poll slower than `HOOK_LEASE_MS` lets another instance poll the same hook at the same time. The unique keys still prevent a second stored event and a second run (the run row is inserted before any step), but the service is called twice and the losing instance may mark the event `failed` although its run succeeded.
