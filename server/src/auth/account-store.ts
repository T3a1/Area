export interface AccountRecord {
  id: string;
  emailVerifiedAt: Date | null;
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
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void>;

  /**
   * In one transaction: deletes the confirmation if it exists and has not
   * expired, and sets `email_verified_at`. False if there was nothing to use.
   */
  abstract consumeConfirmation(tokenHash: string, now: Date): Promise<boolean>;
}
