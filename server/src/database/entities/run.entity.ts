import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Event } from './event.entity.js';
import { Workflow } from './workflow.entity.js';

export const RUN_STATUSES = ['running', 'succeeded', 'failed'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const RUN_BRANCHES = ['then', 'else'] as const;
export type RunBranch = (typeof RUN_BRANCHES)[number];

const inList = (values: readonly string[]) =>
  values.map((v) => `'${v}'`).join(', ');

/**
 * One execution of a workflow for one trigger event (ADR-0008). Shown in the
 * run history of the web and mobile clients.
 */
@Entity({ name: 'runs' })
@Index('runs_workflow_id_started_at_idx', ['workflowId', 'startedAt'])
@Check('runs_status_check', `"status" IN (${inList(RUN_STATUSES)})`)
@Check('runs_branch_check', `"branch" IN (${inList(RUN_BRANCHES)})`)
export class Run {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'runs_pkey',
  })
  id: string;

  @Column({ name: 'workflow_id', type: 'uuid' })
  workflowId: string;

  @ManyToOne(() => Workflow, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'workflow_id',
    foreignKeyConstraintName: 'runs_workflow_id_fkey',
  })
  workflow?: Relation<Workflow>;

  /** The trigger event; one event creates at most one run. */
  @Column({ name: 'event_id', type: 'uuid', nullable: true })
  eventId: string | null;

  @OneToOne(() => Event, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'event_id',
    foreignKeyConstraintName: 'runs_event_id_fkey',
  })
  event?: Relation<Event>;

  @Column({ type: 'text', default: 'running' })
  status: RunStatus;

  /** Branch taken after the condition; null until it is evaluated. */
  @Column({ type: 'text', nullable: true })
  branch: RunBranch | null;

  /** Per-step results (id, status, output, error), in execution order. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  steps: unknown[];

  @Column({ type: 'text', nullable: true })
  error: string | null;

  /**
   * Service whose connection is missing or expired, when that is why the run
   * failed; clients offer to reconnect it. Null otherwise (#190).
   */
  @Column({ name: 'needs_reconnect', type: 'text', nullable: true })
  needsReconnect: string | null;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;
}
