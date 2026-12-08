import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Workflow } from './workflow.entity.js';

/**
 * The polling state of a workflow's trigger (one per workflow, ADR-0008).
 * The scheduler claims due hooks with `FOR UPDATE SKIP LOCKED` and a lease
 * (ADR-0007).
 */
@Entity({ name: 'hooks' })
@Index('hooks_next_poll_at_idx', ['nextPollAt'])
export class Hook {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'hooks_pkey',
  })
  id: string;

  @Column({ name: 'workflow_id', type: 'uuid' })
  workflowId: string;

  @OneToOne(() => Workflow, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'workflow_id',
    foreignKeyConstraintName: 'hooks_workflow_id_fkey',
  })
  workflow?: Relation<Workflow>;

  /** Where the last poll stopped (service-specific: last id, etag, date…). */
  @Column({ type: 'jsonb', nullable: true })
  cursor: Record<string, unknown> | null;

  @Column({ name: 'next_poll_at', type: 'timestamptz', default: () => 'now()' })
  nextPollAt: Date;

  /** Set while an instance polls this hook; claimable again once past. */
  @Column({ name: 'lease_until', type: 'timestamptz', nullable: true })
  leaseUntil: Date | null;

  @Column({ name: 'last_polled_at', type: 'timestamptz', nullable: true })
  lastPolledAt: Date | null;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
