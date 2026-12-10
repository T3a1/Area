import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export abstract class TokenCipher {
  abstract encrypt(plaintext: string): string;
  abstract decrypt(ciphertext: string): string;
}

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
