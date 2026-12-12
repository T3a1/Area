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
} from 'typeorm';
import { User } from './user.entity.js';

/**
 * A pending email confirmation (ADR-0016). Only the SHA-256 of the token sent
 * by mail is stored, as 32 raw bytes: the raw token never reaches the
 * database. A row is deleted when its token is used.
 */
@Entity({ name: 'email_confirmations' })
@Index('email_confirmations_user_id_idx', ['userId'])
@Check(
  'email_confirmations_token_hash_check',
  `octet_length("token_hash") = 32`,
)
export class EmailConfirmation {
  /** SHA-256 digest of the confirmation token: the lookup key. */
  @PrimaryColumn({
    name: 'token_hash',
    type: 'bytea',
    primaryKeyConstraintName: 'email_confirmations_pkey',
  })
  tokenHash: Buffer;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'email_confirmations_user_id_fkey',
  })
  user?: Relation<User>;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
