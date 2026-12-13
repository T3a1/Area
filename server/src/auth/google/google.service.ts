import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AccountStore } from '../account-store.js';
import { AuthService, type LoginResult } from '../auth.service.js';
import { GoogleConfig, type GoogleClient } from './google-config.js';
import { authorizationUrl, fetchGoogleProfile } from './google-oidc.js';
import { createGoogleState, verifyGoogleState } from './google-state.js';

export const LOGIN_CODE_TTL_MS = 60 * 1000;

/** The reasons a client can get in `error` on its return address. */
export type GoogleLoginError =
  'access_denied' | 'account_exists' | 'email_not_verified' | 'server_error';

interface PendingLogin {
  userId: string;
  codeChallenge: string;
  expiresAt: number;
}

@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);
  /** In memory: they live one minute and the server is a single process. */
  private readonly pending = new Map<string, PendingLogin>();

  constructor(
    private readonly config: GoogleConfig,
    private readonly accounts: AccountStore,
    private readonly auth: AuthService,
  ) {}

  /** The Google address to send the user's browser to. */
  start(
    redirectUri: string,
    clientState: string,
    codeChallenge: string,
  ): string {
    const client = this.client();
    if (!this.config.returnUrls().includes(redirectUri)) {
      throw new BadRequestException('This redirect_uri is not allowed.');
    }
    const nonce = randomBytes(16).toString('base64url');
    const state = createGoogleState(
      { redirectUri, clientState, codeChallenge, nonce },
      this.config.stateSecret(),
    );
    return authorizationUrl(client, this.config.callbackUrl(), state, nonce);
  }

  /** The client address to send the browser back to, with `code` or `error`. */
  async complete(state?: string, code?: string): Promise<string> {
    const client = this.client();
    const sent = state
      ? verifyGoogleState(state, this.config.stateSecret())
      : null;
    if (!sent) {
      throw new BadRequestException('Invalid or expired state.');
    }
    const back = (name: 'code' | 'error', value: string) => {
      const url = new URL(sent.redirectUri);
      url.searchParams.set(name, value);
      url.searchParams.set('state', sent.clientState);
      return url.toString();
    };
    const refuse = (error: GoogleLoginError) => back('error', error);

    // Google sends `error` instead of `code` when the user cancels.
    if (!code) return refuse('access_denied');
    try {
      const profile = await fetchGoogleProfile(
        client,
        this.config.callbackUrl(),
        code,
        sent.nonce,
      );
      if (!profile.emailVerified) return refuse('email_not_verified');
      const userId = await this.accounts.resolveIdentity(
        {
          provider: 'google',
          subject: profile.subject,
          email: profile.email,
          ownsEmail: profile.ownsEmail,
        },
        new Date(),
      );
      if (!userId) return refuse('account_exists');
      return back('code', this.issueCode(userId, sent.codeChallenge));
    } catch (error) {
      this.logger.warn(`Google sign-in failed: ${(error as Error).name}`);
      return refuse('server_error');
    }
  }

  /** Single use: the code is gone after the first attempt, right or wrong. */
  async exchange(code: string, codeVerifier: string): Promise<LoginResult> {
    const login = this.pending.get(code);
    this.pending.delete(code);
    const challenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    if (
      !login ||
      login.expiresAt <= Date.now() ||
      login.codeChallenge !== challenge
    ) {
      throw new BadRequestException('The sign-in code is not valid.');
    }
    return this.auth.openSession(login.userId);
  }

  private issueCode(userId: string, codeChallenge: string): string {
    const now = Date.now();
    for (const [code, login] of this.pending) {
      if (login.expiresAt <= now) this.pending.delete(code);
    }
    const code = randomBytes(32).toString('base64url');
    this.pending.set(code, {
      userId,
      codeChallenge,
      expiresAt: now + LOGIN_CODE_TTL_MS,
    });
    return code;
  }

  private client(): GoogleClient {
    const client = this.config.client();
    if (!client) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured.',
      );
    }
    return client;
  }
}
