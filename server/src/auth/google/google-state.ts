import { createHmac, timingSafeEqual } from 'node:crypto';

export const STATE_TTL_MS = 10 * 60 * 1000;

/** What the server needs back when Google calls the callback. */
export interface GoogleState {
  redirectUri: string;
  /** The client's own `state`, returned to it unchanged. */
  clientState: string;
  codeChallenge: string;
  /** Must come back inside the ID token. */
  nonce: string;
}

// The prefix keeps this signature apart from the other uses of the secret.
function sign(body: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`google-login.${body}`).digest();
}

export function createGoogleState(
  state: GoogleState,
  secret: string,
  now = Date.now(),
): string {
  const payload = { ...state, expiresAt: now + STATE_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, secret).toString('base64url')}`;
}

/** Null when the value was not signed here, was altered or has expired. */
export function verifyGoogleState(
  value: string,
  secret: string,
  now = Date.now(),
): GoogleState | null {
  const [body, signature, ...rest] = value.split('.');
  if (!body || !signature || rest.length > 0) return null;

  const expected = sign(body, secret);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  // Signed by us, so the shape is the one `createGoogleState` wrote.
  const { expiresAt, ...state } = JSON.parse(
    Buffer.from(body, 'base64url').toString('utf8'),
  ) as GoogleState & { expiresAt: number };
  return expiresAt > now ? state : null;
}
