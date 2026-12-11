import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Hook } from '../database/entities/index.js';

interface HookRow {
  id: string;
  workflow_id: string;
  cursor: Record<string, unknown> | null;
  next_poll_at: Date;
  lease_until: Date | null;
  last_polled_at: Date | null;
  last_error: string | null;
  created_at: Date;
}

// One statement, so the row locks last only as long as the claim itself
// (ADR-0007): the poll runs afterwards, protected by the lease. `SKIP LOCKED`
// makes concurrent instances take different rows instead of waiting. The CTE
// lets `DataSource.query` return the rows (a bare UPDATE returns
// `[rows, count]`).
const CLAIM_DUE_HOOKS = `
  WITH claimed AS (
    UPDATE hooks
       SET lease_until = now() + $2::integer * interval '1 millisecond'
     WHERE id IN (
       SELECT h.id
         FROM hooks h
         JOIN workflows w ON w.id = h.workflow_id
        WHERE w.enabled
          AND h.next_poll_at <= now()
          AND (h.lease_until IS NULL OR h.lease_until < now())
        ORDER BY h.next_poll_at
        LIMIT $1
          FOR UPDATE OF h SKIP LOCKED
     )
    RETURNING *
  )
  SELECT * FROM claimed ORDER BY next_poll_at`;

// Every enabled workflow gets its hook (one per workflow, ADR-0008), whether
// it was created by the API or written directly to the database.
const ENSURE_HOOKS = `
  INSERT INTO hooks (workflow_id)
  SELECT w.id
    FROM workflows w
   WHERE w.enabled
     AND NOT EXISTS (SELECT 1 FROM hooks h WHERE h.workflow_id = w.id)
  ON CONFLICT (workflow_id) DO NOTHING`;

const RELEASE_HOOK = `
  UPDATE hooks
     SET lease_until = NULL,
         last_polled_at = now(),
         last_error = $2,
         next_poll_at = now() + $3::integer * interval '1 millisecond'
   WHERE id = $1`;

/**
 * Claims due hooks with `FOR UPDATE SKIP LOCKED` and a lease, and releases
 * them after the poll (ADR-0003, ADR-0007). A hook whose lease expired (dead
 * instance) is claimable again.
 */
@Injectable()
export class HookClaimer {
  constructor(private readonly db: DataSource) {}

  /** Creates the missing hooks of enabled workflows (due at once). */
  async ensureHooks(): Promise<void> {
    await this.db.query(ENSURE_HOOKS);
  }

  /**
   * Reserves up to `limit` hooks that are due, whose workflow is enabled and
   * that no other instance holds, for `leaseMs` milliseconds.
   */
  async claimDue(limit: number, leaseMs: number): Promise<Hook[]> {
    const rows: HookRow[] = await this.db.query(CLAIM_DUE_HOOKS, [
      limit,
      leaseMs,
    ]);
    return rows.map((row) => this.toHook(row));
  }

  /**
   * Ends the lease: records the poll (and its error, if any) and schedules
   * the next one `nextPollInMs` from now.
   */
  async release(
    hookId: string,
    nextPollInMs: number,
    error: string | null = null,
  ): Promise<void> {
    await this.db.query(RELEASE_HOOK, [hookId, error, nextPollInMs]);
  }

  private toHook(row: HookRow): Hook {
    return this.db.getRepository(Hook).create({
      id: row.id,
      workflowId: row.workflow_id,
      cursor: row.cursor,
      nextPollAt: row.next_poll_at,
      leaseUntil: row.lease_until,
      lastPolledAt: row.last_polled_at,
      lastError: row.last_error,
      createdAt: row.created_at,
    });
  }
}
