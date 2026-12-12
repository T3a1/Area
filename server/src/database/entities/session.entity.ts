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
import { User } from './user.entity.js';

/**
 * A login session (ADR-0016). Only the SHA-256 of the bearer token is stored,
 * as 32 raw bytes: the raw token never reaches the database. Logout deletes
 * the row.
 */
@Entity({ name: 'sessions' })
// The UNIQUE index is the lookup used on every authenticated request.
@Unique('sessions_token_hash_key', ['tokenHash'])
// Keeps "revoke every session of a user" cheap.
@Index('sessions_user_id_idx', ['userId'])
@Check('sessions_token_hash_check', `octet_length("token_hash") = 32`)
export class Session {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'sessions_pkey',
  })
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'sessions_user_id_fkey',
  })
  user?: Relation<User>;

  /** SHA-256 digest of the bearer token. */
  @Column({ name: 'token_hash', type: 'bytea' })
  tokenHash: Buffer;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
