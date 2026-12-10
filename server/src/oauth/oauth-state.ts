import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const STATE_TTL_SECONDS = 600;

export interface OauthState {
  userId: string;
  service: string;

  returnTo: string | null;
}

interface StatePayload {
  u: string;
  s: string;
  r: string | null;

  e: number;

  n: string;
}

function sign(body: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(body).digest();
}

export function createState(
  state: OauthState,
  secret: string,
  now = Date.now(),
): string {
  const payload: StatePayload = {
    u: state.userId,
    s: state.service,
    r: state.returnTo,
    e: Math.floor(now / 1000) + STATE_TTL_SECONDS,
    n: randomBytes(8).toString('base64url'),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, secret).toString('base64url')}`;
}

export function verifyState(
  value: string,
  secret: string,
  now = Date.now(),
): OauthState | null {
  const [body, signature, ...rest] = value.split('.');
  if (!body || !signature || rest.length > 0) return null;

  const expected = sign(body, secret);
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }

  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof payload.e !== 'number' || payload.e * 1000 < now) return null;
  return { userId: payload.u, service: payload.s, returnTo: payload.r };
}
