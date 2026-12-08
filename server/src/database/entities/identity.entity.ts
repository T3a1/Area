import {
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
import { User } from './user.entity.js';

/** A login identity from an external provider (OAuth2/OIDC), linked to a user. */
@Entity({ name: 'identities' })
@Unique('identities_provider_provider_user_id_key', [
  'provider',
  'providerUserId',
])
@Index('identities_user_id_idx', ['userId'])
export class Identity {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'identities_pkey',
  })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'identities_user_id_fkey',
  })
  user?: Relation<User>;

  /** Provider key, e.g. `google`, `github`. */
  @Column({ type: 'text' })
  provider: string;

  /** The user's stable id at the provider (OIDC `sub`). */
  @Column({ name: 'provider_user_id', type: 'text' })
  providerUserId: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
