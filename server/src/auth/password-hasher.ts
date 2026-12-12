import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

// OWASP minimum profile for Argon2id (ADR-0016).
const MEMORY_KIB = 19456;
const PASSES = 2;
const PARALLELISM = 1;
const TAG_LENGTH = 32;
const SALT_LENGTH = 16;

/** Hashes passwords with Argon2id and stores them as PHC strings. */
export class PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_LENGTH);
    const tag = await this.derive(password, salt, {
      m: MEMORY_KIB,
      t: PASSES,
      p: PARALLELISM,
    });
    return `$argon2id$v=19$m=${MEMORY_KIB},t=${PASSES},p=${PARALLELISM}$${salt.toString('base64url')}$${tag.toString('base64url')}`;
  }

  /** False for a wrong password and for a value that is not a valid hash. */
  async verify(password: string, stored: string): Promise<boolean> {
    const parsed = parse(stored);
    if (!parsed) return false;
    const tag = await this.derive(
      password,
      parsed.salt,
      parsed.params,
      parsed.tag.length,
    );
    return tag.length === parsed.tag.length && timingSafeEqual(tag, parsed.tag);
  }

  private async derive(
    password: string,
    salt: Buffer,
    params: { m: number; t: number; p: number },
    tagLength = TAG_LENGTH,
  ): Promise<Buffer> {
    return Buffer.from(
      await argon2Async('argon2id', {
        message: Buffer.from(password, 'utf8'),
        nonce: salt,
        memory: params.m,
        passes: params.t,
        parallelism: params.p,
        tagLength,
      }),
    );
  }
}

interface ParsedHash {
  params: { m: number; t: number; p: number };
  salt: Buffer;
  tag: Buffer;
}

function parse(stored: string): ParsedHash | null {
  const parts = stored.split('$');
  // ['', 'argon2id', 'v=19', 'm=..,t=..,p=..', salt, tag]
  if (parts.length !== 6 || parts[1] !== 'argon2id' || parts[2] !== 'v=19') {
    return null;
  }
  const match = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(parts[3]);
  if (!match) return null;
  const salt = Buffer.from(parts[4], 'base64url');
  const tag = Buffer.from(parts[5], 'base64url');
  if (salt.length < 8 || tag.length < 16) return null;
  return {
    params: { m: Number(match[1]), t: Number(match[2]), p: Number(match[3]) },
    salt,
    tag,
  };
}
