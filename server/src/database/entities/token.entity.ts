import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Subscription } from './subscription.entity.js';

/**
 * OAuth tokens of a subscription. Token values are stored encrypted: the
 * auth/OAuth module encrypts and decrypts them, this table only holds
 * ciphertext.
 */
@Entity({ name: 'tokens' })
export class Token {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'tokens_pkey',
  })
  id: string;

  @Column({ name: 'subscription_id', type: 'uuid' })
  subscriptionId: string;

  @OneToOne(() => Subscription, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'subscription_id',
    foreignKeyConstraintName: 'tokens_subscription_id_fkey',
  })
  subscription?: Relation<Subscription>;

  @Column({ name: 'access_token_ciphertext', type: 'text' })
  accessTokenCiphertext: string;

  @Column({ name: 'refresh_token_ciphertext', type: 'text', nullable: true })
  refreshTokenCiphertext: string | null;

  /** Null when the provider gives no expiry. */
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  scopes: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
