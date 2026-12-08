import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { User } from './user.entity.js';

/** A user's connection to a service of the node registry (one per service). */
@Entity({ name: 'subscriptions' })
// Also serves as the index on user_id (leftmost column).
@Unique('subscriptions_user_id_service_key', ['userId', 'service'])
export class Subscription {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'subscriptions_pkey',
  })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'subscriptions_user_id_fkey',
  })
  user?: Relation<User>;

  /** Service name as declared in `about.json`, e.g. `github`. */
  @Column({ type: 'text' })
  service: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
