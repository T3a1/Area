import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AccountStore, type Profile } from './account-store.js';
import { Mailer } from './mailer.js';
import { PasswordHasher } from './password-hasher.js';

const CONFIRMATION_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface LoginResult {
  token: string;
  expiresAt: Date;
}

/** SHA-256 of a token, as stored in the database (32 raw bytes). */
export function hashToken(token: string): Buffer {
  return createHash('sha256').update(token).digest();
}

@Injectable()
export class AuthService {
  private readonly hasher = new PasswordHasher();
  /** Verified when the email is unknown, so timing does not reveal accounts. */
  private dummyHash: Promise<string> | null = null;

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

  /**
   * Wrong email or password: one 401. "Not confirmed" is only revealed after
   * a correct password.
   */
  async login(rawEmail: string, password: string): Promise<LoginResult> {
    const email = rawEmail.trim().toLowerCase();
    const credentials = await this.accounts.findCredentials(email);
    const hash = credentials?.passwordHash ?? (await this.dummy());
    const valid = await this.hasher.verify(password, hash);
    if (!credentials?.passwordHash || !valid) {
      throw new UnauthorizedException('Wrong email or password.');
    }
    if (!credentials.emailVerifiedAt) {
      throw new ForbiddenException('The email address is not confirmed.');
    }
    return this.openSession(credentials.id);
  }

  /** Every way of signing in ends here, with the same kind of session. */
  async openSession(userId: string): Promise<LoginResult> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.accounts.createSession(userId, hashToken(token), expiresAt);
    return { token, expiresAt };
  }

  async logout(token: string): Promise<void> {
    await this.accounts.deleteSession(hashToken(token));
  }

  /** The user of a bearer token, or null if it is unknown or expired. */
  async authenticate(
    token: string,
    now = new Date(),
  ): Promise<{ id: string } | null> {
    const session = await this.accounts.findSession(hashToken(token), now);
    return session ? { id: session.userId } : null;
  }

  /**
   * The signed-in user's own account. 401 if the user no longer exists, so a
   * token left from a deleted account opens nothing.
   */
  async profile(userId: string): Promise<Profile> {
    const profile = await this.accounts.findProfile(userId);
    if (!profile) throw new UnauthorizedException();
    return profile;
  }

  private dummy(): Promise<string> {
    this.dummyHash ??= this.hasher.hash(randomBytes(16).toString('hex'));
    return this.dummyHash;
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
