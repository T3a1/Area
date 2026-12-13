import type { GoogleClient } from './google-config.js';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const TIMEOUT_MS = 10_000;

export interface GoogleProfile {
  subject: string;
  email: string;
  emailVerified: boolean;
  /** Google hosts the mailbox (Gmail or a Workspace domain). */
  ownsEmail: boolean;
}

export function authorizationUrl(
  client: GoogleClient,
  callbackUrl: string,
  state: string,
  nonce: string,
): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: callbackUrl,
    response_type: 'code',
    scope: 'openid email',
    state,
    nonce,
  }).toString();
  return url.toString();
}

/**
 * Trades the authorization code for an ID token and checks its claims. The
 * token comes straight from Google over TLS, so TLS stands for the signature
 * check (OpenID Connect Core 3.1.3.7). Never use this on a token received from
 * a client. Throws on any failure, without any token in the message.
 */
export async function fetchGoogleProfile(
  client: GoogleClient,
  callbackUrl: string,
  code: string,
  nonce: string,
  now = Date.now(),
): Promise<GoogleProfile> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      redirect_uri: callbackUrl,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Google token endpoint answered ${response.status}`);
  }
  const { id_token: idToken } = (await response.json()) as {
    id_token?: unknown;
  };
  const claims = decodeClaims(idToken);

  if (!ISSUERS.includes(claims.iss as string)) throw invalid('iss');
  if (claims.aud !== client.clientId) throw invalid('aud');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now) {
    throw invalid('exp');
  }
  if (claims.nonce !== nonce) throw invalid('nonce');
  const { sub, email, hd } = claims;
  if (typeof sub !== 'string' || !sub) throw invalid('sub');
  if (typeof email !== 'string' || !email) throw invalid('email');

  const address = email.toLowerCase();
  const emailVerified = claims.email_verified === true;
  return {
    subject: sub,
    email: address,
    emailVerified,
    ownsEmail:
      emailVerified &&
      (address.endsWith('@gmail.com') || typeof hd === 'string'),
  };
}

function decodeClaims(idToken: unknown): Record<string, unknown> {
  const payload = typeof idToken === 'string' ? idToken.split('.')[1] : null;
  if (!payload) throw invalid('format');
  return JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
}

function invalid(claim: string): Error {
  return new Error(`Invalid ID token: ${claim}`);
}
