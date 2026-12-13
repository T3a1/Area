import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

const DEFAULT_CALLBACK_BASE_URL = 'http://localhost:8080';
const DEFAULT_WEB_URL = 'http://localhost:8081';
const MOBILE_RETURN_URL = 'area://auth/google';

export interface GoogleClient {
  clientId: string;
  clientSecret: string;
}

/** Reads the Google sign-in variables (ADR-0018). Nothing here is logged. */
@Injectable()
export class GoogleConfig {
  private readonly generatedStateSecret = randomBytes(32).toString('hex');

  /** Null when Google sign-in is not configured: the routes answer 503. */
  client(): GoogleClient | null {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }

  /** The address to register in the Google Cloud console. */
  callbackUrl(): string {
    const base = process.env.OAUTH_CALLBACK_BASE_URL;
    return `${trimSlash(base || DEFAULT_CALLBACK_BASE_URL)}/auth/google/callback`;
  }

  /** The only client addresses a sign-in may end on. */
  returnUrls(): string[] {
    const configured = (process.env.AUTH_RETURN_URLS ?? '')
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean);
    if (configured.length > 0) return configured;
    const web = trimSlash(process.env.WEB_BASE_URL || DEFAULT_WEB_URL);
    return [`${web}/auth/google`, MOBILE_RETURN_URL];
  }

  stateSecret(): string {
    return process.env.OAUTH_STATE_SECRET || this.generatedStateSecret;
  }
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}
