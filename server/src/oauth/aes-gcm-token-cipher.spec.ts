import { ServiceUnavailableException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { AesGcmTokenCipher, parseTokenKeys } from './aes-gcm-token-cipher.js';
import { type TokenContext, TokenDecryptionError } from './token-cipher.js';

const key = () => randomBytes(32).toString('base64');
const context: TokenContext = {
  service: 'github',
  userId: 'user-1',
  kind: 'access',
};

function cipherWith(keys: string): AesGcmTokenCipher {
  vi.stubEnv('TOKEN_ENCRYPTION_KEYS', keys);
  return new AesGcmTokenCipher();
}

function alter(value: string, index: number): string {
  const replacement = value[index] === 'A' ? 'B' : 'A';
  return value.slice(0, index) + replacement + value.slice(index + 1);
}

describe('AES-256-GCM token cipher', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('decrypts what it encrypted', () => {
    const cipher = cipherWith(`k1:${key()}`);
    const stored = cipher.encrypt('gho_clear_token', context);
    expect(cipher.decrypt(stored, context)).toBe('gho_clear_token');
  });

  it('stores the version and the key id, never the clear token', () => {
    const cipher = cipherWith(`main-2026:${key()}`);
    const stored = cipher.encrypt('gho_clear_token', context);
    const parts = stored.split(':');
    expect(parts).toHaveLength(5);
    expect(parts.slice(0, 2)).toEqual(['v1', 'main-2026']);
    expect(Buffer.from(parts[2], 'base64url')).toHaveLength(12);
    expect(Buffer.from(parts[4], 'base64url')).toHaveLength(16);
    expect(stored).not.toContain('gho_clear_token');
    expect(Buffer.from(parts[3], 'base64url').toString()).not.toContain(
      'gho_clear_token',
    );
  });

  it('never produces the same value twice for the same token', () => {
    const cipher = cipherWith(`k1:${key()}`);
    expect(cipher.encrypt('same', context)).not.toBe(
      cipher.encrypt('same', context),
    );
  });

  it('rejects the value when any single character is altered', () => {
    const cipher = cipherWith(`k1:${key()}`);
    const stored = cipher.encrypt('gho_clear_token', context);
    for (let index = 0; index < stored.length; index++) {
      if (stored[index] === ':') continue;
      expect(
        () => cipher.decrypt(alter(stored, index), context),
        `character ${index}`,
      ).toThrow(TokenDecryptionError);
    }
  });

  it('rejects one flipped bit in the ciphertext or in the tag', () => {
    const cipher = cipherWith(`k1:${key()}`);
    const parts = cipher.encrypt('gho_clear_token', context).split(':');
    for (const part of [3, 4]) {
      const bytes = Buffer.from(parts[part], 'base64url');
      bytes[0] ^= 1;
      const altered = [...parts];
      altered[part] = bytes.toString('base64url');
      expect(() => cipher.decrypt(altered.join(':'), context)).toThrow(
        TokenDecryptionError,
      );
    }
  });

  it.each<[string, Partial<TokenContext>]>([
    ['another user', { userId: 'user-2' }],
    ['another service', { service: 'discord' }],
    ['the other kind of token', { kind: 'refresh' }],
  ])('rejects a ciphertext presented for %s', (_name, change) => {
    const cipher = cipherWith(`k1:${key()}`);
    const stored = cipher.encrypt('gho_clear_token', context);
    expect(() => cipher.decrypt(stored, { ...context, ...change })).toThrow(
      TokenDecryptionError,
    );
  });

  it.each(['', 'gho_clear_token', 'v1:k1', 'v2:k1:a:b:c', 'v1:k1:a:b:c:d'])(
    'rejects the malformed value %j',
    (value) => {
      const cipher = cipherWith(`k1:${key()}`);
      expect(() => cipher.decrypt(value, context)).toThrow(
        TokenDecryptionError,
      );
    },
  );

  it('rejects a value encrypted with a key the server no longer has', () => {
    const stored = cipherWith(`old:${key()}`).encrypt('token', context);
    const cipher = cipherWith(`new:${key()}`);
    expect(() => cipher.decrypt(stored, context)).toThrow(TokenDecryptionError);
  });

  it('rejects a value whose key id points to a different key', () => {
    const stored = cipherWith(`k1:${key()}`).encrypt('token', context);
    const cipher = cipherWith(`k1:${key()}`);
    expect(() => cipher.decrypt(stored, context)).toThrow(TokenDecryptionError);
  });

  it('rotates: the first key encrypts, older keys still decrypt', () => {
    const oldKey = key();
    const before = cipherWith(`k1:${oldKey}`);
    const oldValue = before.encrypt('old-token', context);

    const after = cipherWith(`k2:${key()},k1:${oldKey}`);
    expect(after.decrypt(oldValue, context)).toBe('old-token');
    const newValue = after.encrypt('new-token', context);
    expect(newValue).toMatch(/^v1:k2:/);
    expect(after.decrypt(newValue, context)).toBe('new-token');
  });

  it('encrypts nothing without a key', () => {
    const cipher = cipherWith('');
    expect(() => cipher.encrypt('token', context)).toThrow(
      ServiceUnavailableException,
    );
    expect(() => cipher.decrypt('v1:k1:a:b:c', context)).toThrow(
      TokenDecryptionError,
    );
  });

  it('says nothing about the token or the key in its errors', () => {
    const secret = key();
    const cipher = cipherWith(`k1:${secret}`);
    const stored = cipher.encrypt('gho_clear_token', context);
    try {
      cipher.decrypt(`${stored}x`, context);
      expect.unreachable();
    } catch (error) {
      const text = `${(error as Error).message} ${(error as Error).stack}`;
      expect(text).not.toContain('gho_clear_token');
      expect(text).not.toContain(stored);
      expect(text).not.toContain(secret);
    }
  });

  describe('key list', () => {
    it('is empty when the variable is missing or blank', () => {
      expect(parseTokenKeys(undefined)).toEqual([]);
      expect(parseTokenKeys('  ')).toEqual([]);
    });

    it('reads every entry in order', () => {
      const keys = parseTokenKeys(`k2:${key()}, k1:${key()}`);
      expect(keys.map((entry) => entry.id)).toEqual(['k2', 'k1']);
      expect(keys.every((entry) => entry.key.length === 32)).toBe(true);
    });

    it.each([
      ['no key id', () => key()],
      ['an invalid key id', () => `Key One:${key()}`],
      [
        'a key that is too short',
        () => `k1:${randomBytes(16).toString('base64')}`,
      ],
      ['a key that is not base64', () => 'k1:not-base64-at-all!'],
      ['the same key id twice', () => `k1:${key()},k1:${key()}`],
      ['an empty entry', () => `k1:${key()},`],
    ])('stops on %s', (_name, make) => {
      expect(() => parseTokenKeys(make())).toThrow(/TOKEN_ENCRYPTION_KEYS/);
    });

    it('never repeats the key in its error', () => {
      const short = randomBytes(16).toString('base64');
      let message = '';
      try {
        parseTokenKeys(`k1:${short}`);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toContain('TOKEN_ENCRYPTION_KEYS');
      expect(message).not.toContain(short);
    });
  });
});
