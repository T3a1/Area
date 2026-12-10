import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { OauthProvider } from './oauth-providers.js';

const DEFAULT_CALLBACK_BASE_URL = 'http://localhost:8080';

export interface OauthClient {
  clientId: string;
  clientSecret: string;
}

@Injectable()
export class OauthConfig {
  private readonly generatedStateSecret = randomBytes(32).toString('hex');

  client(provider: OauthProvider): OauthClient | null {
    const clientId = process.env[provider.clientIdEnv];
    const clientSecret = process.env[provider.clientSecretEnv];
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }

  redirectUri(service: string): string {
    const base = (
      process.env.OAUTH_CALLBACK_BASE_URL || DEFAULT_CALLBACK_BASE_URL
    ).replace(/\/+$/, '');
    return `${base}/oauth/callback/${service}`;
  }

  returnUrls(): string[] {
    return (process.env.OAUTH_RETURN_URLS ?? '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean);
  }

  stateSecret(): string {
    return process.env.OAUTH_STATE_SECRET || this.generatedStateSecret;
  }
}
