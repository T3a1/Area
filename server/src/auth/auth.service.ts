import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AccountStore } from './account-store.js';
import { Mailer } from './mailer.js';
import { PasswordHasher } from './password-hasher.js';

const CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;

/** SHA-256 of a token, as stored in the database (32 raw bytes). */
export function hashToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

@Injectable()
export class AuthService {
  private readonly hasher = new PasswordHasher();

  constructor(
    private readonly accounts: AccountStore,
    private readonly mailer: Mailer,
  ) {}

  /**
   * Creates the account and mails a confirmation link. Gives the same result
   * for a new and for an existing address, so it reveals no account.
   */
  async register(rawEmail: string, password: string): Promise<void> {
    const email = rawEmail.trim().toLowerCase();
    const existing = await this.accounts.findByEmail(email);
    if (existing?.emailVerifiedAt) return;

    const account =
      existing ??
      (await this.accounts.createUser(email, await this.hasher.hash(password)));
    if (!account) return;
    await this.sendConfirmation(account.id, email);
  }

  /** Activates the account; unknown, expired and used tokens look the same. */
  async confirm(token: string, now = new Date()): Promise<void> {
    const done = await this.accounts.consumeConfirmation(hashToken(token), now);
    if (!done) {
      throw new BadRequestException('The confirmation link is not valid.');
    }
  }

  private async sendConfirmation(userId: string, email: string): Promise<void> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    await this.accounts.saveConfirmation(
      userId,
      hashToken(token),
      new Date(Date.now() + CONFIRMATION_TTL_MS),
    );
    await this.mailer.sendConfirmation(email, token);
  }
}
