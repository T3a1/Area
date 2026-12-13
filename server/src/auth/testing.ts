import {
  AccountStore,
  type AccountRecord,
  type ExternalIdentity,
} from './account-store.js';
import { Mailer } from './mailer.js';

interface FakeUser extends AccountRecord {
  email: string;
  passwordHash: string | null;
  createdAt: Date;
}

export class FakeStore extends AccountStore {
  users: FakeUser[] = [];
  sessions = new Map<string, { userId: string; expiresAt: Date }>();
  identities = new Map<string, string>();
  confirmations = new Map<string, { userId: string; expiresAt: Date }>();

  static key(hash: Buffer): string {
    return hash.toString('hex');
  }

  async findByEmail(email: string) {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async createUser(email: string, passwordHash: string) {
    const user = {
      id: `u${this.users.length + 1}`,
      email,
      passwordHash,
      emailVerifiedAt: null,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }
  async findCredentials(email: string) {
    return this.users.find((u) => u.email === email) ?? null;
  }
  async createSession(userId: string, tokenHash: Buffer, expiresAt: Date) {
    this.sessions.set(FakeStore.key(tokenHash), { userId, expiresAt });
  }
  async resolveIdentity(identity: ExternalIdentity, now: Date) {
    const key = `${identity.provider}:${identity.subject}`;
    const known = this.identities.get(key);
    if (known) return known;
    let user = this.users.find((u) => u.email === identity.email);
    if (!user) {
      user = {
        id: `u${this.users.length + 1}`,
        email: identity.email,
        passwordHash: null,
        emailVerifiedAt: now,
        createdAt: now,
      } as unknown as FakeUser;
      this.users.push(user);
    } else {
      if (!identity.ownsEmail) return null;
      if (!user.emailVerifiedAt) {
        user.passwordHash = null;
        user.emailVerifiedAt = now;
        for (const [hash, c] of this.confirmations) {
          if (c.userId === user.id) this.confirmations.delete(hash);
        }
      }
    }
    this.identities.set(key, user.id);
    return user.id;
  }
  async findSession(tokenHash: Buffer, now: Date) {
    const s = this.sessions.get(FakeStore.key(tokenHash));
    return s && s.expiresAt > now ? { userId: s.userId } : null;
  }
  async deleteSession(tokenHash: Buffer) {
    this.sessions.delete(FakeStore.key(tokenHash));
  }
  async findProfile(userId: string) {
    const user = this.users.find((u) => u.id === userId);
    return user
      ? { id: user.id, email: user.email, createdAt: user.createdAt }
      : null;
  }
  async saveConfirmation(userId: string, tokenHash: Buffer, expiresAt: Date) {
    for (const [hash, c] of this.confirmations) {
      if (c.userId === userId) this.confirmations.delete(hash);
    }
    this.confirmations.set(FakeStore.key(tokenHash), { userId, expiresAt });
  }
  async consumeConfirmation(tokenHash: Buffer, now: Date) {
    const key = FakeStore.key(tokenHash);
    const found = this.confirmations.get(key);
    if (!found || found.expiresAt <= now) return false;
    this.confirmations.delete(key);
    const user = this.users.find((u) => u.id === found.userId);
    if (user) user.emailVerifiedAt = now;
    return true;
  }
}

export class FakeMailer extends Mailer {
  sent: { to: string; token: string }[] = [];
  async sendConfirmation(to: string, token: string) {
    this.sent.push({ to, token });
  }
}

export const PASSWORD = 'correct horse battery';
