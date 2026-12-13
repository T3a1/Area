/**
 * One entry of `runs.steps` (ADR-0008): what happened to one reaction step of
 * the chosen branch. Read by the run history of the web (M20) and mobile
 * (M24) clients.
 */

export const STEP_STATUSES = ['succeeded', 'failed', 'skipped'] as const;
export type StepStatus = (typeof STEP_STATUSES)[number];

export interface StepRecord {
  /** Step id from the workflow definition. */
  id: string;
  service: string;
  reaction: string;
  status: StepStatus;
  /** ISO 8601; null for a skipped step. */
  startedAt: string | null;
  /** ISO 8601; null for a skipped step. */
  finishedAt: string | null;
  /** What the reaction returned; only on a succeeded step. */
  output?: unknown;
  /** Why the step failed; only on a failed step. */
  error?: string;
  /** Service to reconnect, when the step failed on a missing or expired connection. */
  needsReconnect?: string;
}
