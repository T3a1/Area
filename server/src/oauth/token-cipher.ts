export type TokenKind = 'access' | 'refresh';

export interface TokenContext {
  service: string;
  userId: string;
  kind: TokenKind;
}

export abstract class TokenCipher {
  abstract encrypt(plaintext: string, context: TokenContext): string;
  abstract decrypt(ciphertext: string, context: TokenContext): string;
}

export class TokenDecryptionError extends Error {
  constructor() {
    super('The stored token cannot be decrypted.');
    this.name = 'TokenDecryptionError';
  }
}
