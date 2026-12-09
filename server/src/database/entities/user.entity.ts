import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/** An AREA account. Deleting it cascades to every row the user owns. */
@Entity({ name: 'users' })
@Unique('users_email_key', ['email'])
// The application stores emails lower-cased, so the UNIQUE is case-insensitive.
@Check('users_email_lower_check', `"email" = lower("email")`)
export class User {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'uuidv7()',
    primaryKeyConstraintName: 'users_pkey',
  })
  id: string;

  @Column({ type: 'text' })
  email: string;

  /** Null for accounts created only through an OAuth identity. */
  @Column({ name: 'password_hash', type: 'text', nullable: true })
  passwordHash: string | null;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
