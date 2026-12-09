import { Injectable, ServiceUnavailableException } from '@nestjs/common';

/**
 * Encrypts third-party tokens before they reach the database and decrypts
 * them for the nodes. The `tokens` table only ever holds its output.
 */
export abstract class TokenCipher {
  abstract encrypt(plaintext: string): string;
  abstract decrypt(ciphertext: string): string;
}

/**
 * Placeholder until the encrypted storage exists (M07b, #64): it refuses to
 * work, so no token is stored in clear text in the meantime.
 */
@Injectable()
export class UnavailableTokenCipher extends TokenCipher {
  encrypt(): never {
    throw new ServiceUnavailableException(
      'Token encryption is not available yet.',
    );
  }

  decrypt(): never {
    throw new ServiceUnavailableException(
      'Token encryption is not available yet.',
    );
  }
}
