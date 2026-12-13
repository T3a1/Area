import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  EmailConfirmation,
  Identity,
  Session,
  User,
} from '../database/entities/index.js';
import {
  AccountStore,
  type AccountRecord,
  type Credentials,
  type ExternalIdentity,
  type Profile,
} from './account-store.js';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class TypeormAccountStore extends AccountStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async findByEmail(email: string): Promise<AccountRecord | null> {
    const user = await this.dataSource.getRepository(User).findOneBy({ email });
    return user ? { id: user.id, emailVerifiedAt: user.emailVerifiedAt } : null;
  }

  async createUser(
    email: string,
    passwordHash: string,
  ): Promise<AccountRecord | null> {
    try {
      const users = this.dataSource.getRepository(User);
      const user = await users.save(users.create({ email, passwordHash }));
      return { id: user.id, emailVerifiedAt: user.emailVerifiedAt };
    } catch (error) {
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) return null;
      throw error;
    }
  }

  async saveConfirmation(
    userId: string,
    tokenHash: Buffer,
    expiresAt: Date,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(EmailConfirmation);
      await repo.delete({ userId });
      await repo.insert({ userId, tokenHash, expiresAt });
    });
  }

  async consumeConfirmation(tokenHash: Buffer, now: Date): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const deleted = await manager
        .createQueryBuilder()
        .delete()
        .from(EmailConfirmation)
        .where('token_hash = :tokenHash', { tokenHash })
        .andWhere('expires_at > :now', { now })
        .returning('user_id')
        .execute();
      const row = (deleted.raw as { user_id: string }[])[0];
      if (!row) return false;
      await manager
        .getRepository(User)
        .update({ id: row.user_id }, { emailVerifiedAt: now });
      return true;
    });
  }

  async findCredentials(email: string): Promise<Credentials | null> {
    const user = await this.dataSource.getRepository(User).findOneBy({ email });
    return user
      ? {
          id: user.id,
          emailVerifiedAt: user.emailVerifiedAt,
          passwordHash: user.passwordHash,
        }
      : null;
  }

  async createSession(
    userId: string,
    tokenHash: Buffer,
    expiresAt: Date,
  ): Promise<void> {
    await this.dataSource
      .getRepository(Session)
      .insert({ userId, tokenHash, expiresAt });
  }

  async findSession(
    tokenHash: Buffer,
    now: Date,
  ): Promise<{ userId: string } | null> {
    const session = await this.dataSource
      .getRepository(Session)
      .findOneBy({ tokenHash });
    return session && session.expiresAt > now
      ? { userId: session.userId }
      : null;
  }

  async deleteSession(tokenHash: Buffer): Promise<void> {
    await this.dataSource.getRepository(Session).delete({ tokenHash });
  }

  async findProfile(userId: string): Promise<Profile | null> {
    const user = await this.dataSource.getRepository(User).findOne({
      select: { id: true, email: true, createdAt: true },
      where: { id: userId },
    });
    return user
      ? { id: user.id, email: user.email, createdAt: user.createdAt }
      : null;
  }

  async resolveIdentity(
    identity: ExternalIdentity,
    now: Date,
  ): Promise<string | null> {
    try {
      return await this.linkIdentity(identity, now);
    } catch (error) {
      // Two first sign-ins at once: the second one finds what the first wrote.
      if ((error as { code?: string }).code !== UNIQUE_VIOLATION) throw error;
      return this.linkIdentity(identity, now);
    }
  }

  private linkIdentity(
    { provider, subject, email, ownsEmail }: ExternalIdentity,
    now: Date,
  ): Promise<string | null> {
    return this.dataSource.transaction(async (manager) => {
      const identities = manager.getRepository(Identity);
      const known = await identities.findOneBy({
        provider,
        providerUserId: subject,
      });
      if (known) return known.userId;

      const users = manager.getRepository(User);
      let user = await users.findOneBy({ email });
      if (!user) {
        user = await users.save(
          users.create({ email, passwordHash: null, emailVerifiedAt: now }),
        );
      } else {
        if (!ownsEmail) return null;
        if (!user.emailVerifiedAt) {
          // Whoever registered this password never proved they own the address.
          await users.update(
            { id: user.id },
            { passwordHash: null, emailVerifiedAt: now },
          );
          await manager
            .getRepository(EmailConfirmation)
            .delete({ userId: user.id });
        }
      }
      await identities.insert({
        userId: user.id,
        provider,
        providerUserId: subject,
      });
      return user.id;
    });
  }
}
