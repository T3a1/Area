import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { Hook } from './hook.entity.js';

export const EVENT_STATUSES = [
  'pending',
  'processing',
  'done',
  'failed',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** Name of the dedup constraint, for code that catches the violation. */
export const EVENT_DEDUP_CONSTRAINT = 'events_hook_id_external_event_id_key';

/**
 * An external event seen by a hook. The UNIQUE constraint is the
 * deduplication guarantee (ADR-0003): the same external event is stored once
 * per hook. Retry state lives on the row (ADR-0007); `failed` is the dead
 * letter.
 */
@Entity({ name: 'events' })
@Unique(EVENT_DEDUP_CONSTRAINT, ['hookId', 'externalEventId'])
@Index('events_status_next_attempt_at_idx', ['status', 'nextAttemptAt'])
@Check(
  'events_status_check',
  `"status" IN (${EVENT_STATUSES.map((s) => `'${s}'`).join(', ')})`,
)
@Check('events_attempts_check', `"attempts" >= 0`)
export class Event {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'events_pkey',
  })
  id: string;

  @Column({ name: 'hook_id', type: 'uuid' })
  hookId: string;

  @ManyToOne(() => Hook, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'hook_id',
    foreignKeyConstraintName: 'events_hook_id_fkey',
  })
  hook?: Relation<Hook>;

  /** The event's id at the service (issue id, message id…). */
  @Column({ name: 'external_event_id', type: 'text' })
  externalEventId: string;

  /** The trigger output, read by `{{ trigger.… }}` (ADR-0008). */
  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  @Column({ type: 'text', default: 'pending' })
  status: EventStatus;

  @Column({ type: 'integer', default: 0 })
  attempts: number;

  @Column({
    name: 'next_attempt_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  nextAttemptAt: Date;

  @Column({ name: 'lease_until', type: 'timestamptz', nullable: true })
  leaseUntil: Date | null;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError: string | null;

  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt: Date;
}
