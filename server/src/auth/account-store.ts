export interface AccountRecord {
  id: string;
  emailVerifiedAt: Date | null;
}

export interface Profile {
  id: string;
  email: string;
  createdAt: Date;
}

export interface ExternalIdentity {
  /** Provider key, e.g. `google`. */
  provider: string;
  /** The user's stable id at the provider (OIDC `sub`). */
  subject: string;
  /** Lower-cased, and verified by the provider. */
  email: string;
  /** The provider hosts this mailbox, so it may take over an existing account. */
  ownsEmail: boolean;
}

export interface Credentials extends AccountRecord {
  /** Null for accounts created only through an OAuth identity. */
  passwordHash: string | null;
}

/**
 * What the auth service needs from the database. The TypeORM implementation
 * comes with the `email_confirmations` table (request #172).
 */
export abstract class AccountStore {
  abstract findByEmail(email: string): Promise<AccountRecord | null>;

  /** Null when the email was taken in the meantime. */
  abstract createUser(
    email: string,
    passwordHash: string,
  ): Promise<AccountRecord | null>;

  /** Replaces any pending confirmation of this user. */
  abstract saveConfirmation(
    userId: string,
    tokenHash: Buffer,
    expiresAt: Date,
  ): Promise<void>;

  /**
   * In one transaction: deletes the confirmation if it exists and has not
   * expired, and sets `email_verified_at`. False if there was nothing to use.
   */
  abstract consumeConfirmation(tokenHash: Buffer, now: Date): Promise<boolean>;

  /** The credentials to check at login. Null for an unknown email. */
  abstract findCredentials(email: string): Promise<Credentials | null>;

  abstract createSession(
    userId: string,
    tokenHash: Buffer,
    expiresAt: Date,
  ): Promise<void>;

  /** The live session for this token hash, or null if unknown or expired. */
  abstract findSession(
    tokenHash: Buffer,
    now: Date,
  ): Promise<{ userId: string } | null>;

  abstract deleteSession(tokenHash: Buffer): Promise<void>;

  /**
   * The user of an external identity, in one transaction. A known identity
   * gives its user. A new one creates a user, or links to the user with the
   * same email if `ownsEmail`; linking to an unconfirmed account removes its
   * password. Null when the email is taken and may not be linked.
   */
  abstract resolveIdentity(
    identity: ExternalIdentity,
    now: Date,
  ): Promise<string | null>;

  /** What the user may see of their own account. Null for an unknown id. */
  abstract findProfile(userId: string): Promise<Profile | null>;
}
