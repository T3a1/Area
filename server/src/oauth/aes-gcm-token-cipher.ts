import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import {
  TokenCipher,
  type TokenContext,
  TokenDecryptionError,
} from './token-cipher.js';

const ALGORITHM = 'aes-256-gcm';
const FORMAT_VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_ID = /^[a-z0-9_-]{1,16}$/;

export const TOKEN_ENCRYPTION_KEYS_ENV = 'TOKEN_ENCRYPTION_KEYS';

export interface TokenKey {
  id: string;
  key: Buffer;
}

export function parseTokenKeys(value: string | undefined): TokenKey[] {
  if (!value || value.trim() === '') return [];

  const keys: TokenKey[] = [];
  for (const entry of value.split(',')) {
    const separator = entry.indexOf(':');
    const id = entry.slice(0, separator).trim();
    const encoded = entry.slice(separator + 1).trim();
    if (separator < 1 || !KEY_ID.test(id)) {
      throw new Error(
        `${TOKEN_ENCRYPTION_KEYS_ENV}: each entry must be <key id>:<base64 key>, with a key id matching ${KEY_ID}`,
      );
    }
    const key = Buffer.from(encoded, 'base64');
    if (key.length !== KEY_BYTES || key.toString('base64') !== encoded) {
      throw new Error(
        `${TOKEN_ENCRYPTION_KEYS_ENV}: key "${id}" must be ${KEY_BYTES} bytes in base64`,
      );
    }
    if (keys.some((existing) => existing.id === id)) {
      throw new Error(
        `${TOKEN_ENCRYPTION_KEYS_ENV}: key id "${id}" is listed twice`,
      );
    }
    keys.push({ id, key });
  }
  return keys;
}

function associatedData(context: TokenContext): Buffer {
  return Buffer.from(`${context.service}:${context.userId}:${context.kind}`);
}

function decodeCanonical(value: string): Buffer | null {
  const bytes = Buffer.from(value, 'base64url');
  return bytes.toString('base64url') === value ? bytes : null;
}

@Injectable()
export class AesGcmTokenCipher extends TokenCipher {
  private readonly keys: TokenKey[];

  constructor() {
    super();
    this.keys = parseTokenKeys(process.env[TOKEN_ENCRYPTION_KEYS_ENV]);
  }

  encrypt(plaintext: string, context: TokenContext): string {
    const active = this.keys[0];
    if (!active) {
      throw new ServiceUnavailableException(
        'Token encryption is not configured on this server.',
      );
    }
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, active.key, iv);
    cipher.setAAD(associatedData(context));
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    return [
      FORMAT_VERSION,
      active.id,
      iv.toString('base64url'),
      ciphertext.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
    ].join(':');
  }

  decrypt(stored: string, context: TokenContext): string {
    const [version, keyId, iv, ciphertext, tag, ...rest] = stored.split(':');
    const key = this.keys.find((candidate) => candidate.id === keyId);
    if (
      version !== FORMAT_VERSION ||
      !key ||
      !iv ||
      ciphertext === undefined ||
      !tag ||
      rest.length > 0
    ) {
      throw new TokenDecryptionError();
    }
    const ivBytes = decodeCanonical(iv);
    const tagBytes = decodeCanonical(tag);
    const ciphertextBytes = decodeCanonical(ciphertext);
    if (
      ivBytes?.length !== IV_BYTES ||
      tagBytes?.length !== TAG_BYTES ||
      !ciphertextBytes
    ) {
      throw new TokenDecryptionError();
    }
    try {
      const decipher = createDecipheriv(ALGORITHM, key.key, ivBytes);
      decipher.setAAD(associatedData(context));
      decipher.setAuthTag(tagBytes);
      return Buffer.concat([
        decipher.update(ciphertextBytes),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new TokenDecryptionError();
    }
  }
}
