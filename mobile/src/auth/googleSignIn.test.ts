import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthRequest } from 'expo-auth-session';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import { GOOGLE_REDIRECT_URI, isGoogleReturnLink, signInWithGoogle } from './googleSignIn';
import { loadSession } from './session';

jest.mock('expo-auth-session', () => {
  const actual = jest.requireActual('expo-auth-session');
  return { ...actual, AuthRequest: jest.fn() };
});

const BASE_URL = 'https://area.example.com';
const SESSION = { token: 'abc', expiresAt: '2999-01-01T00:00:00.000Z' };
const VERIFIER = 'verifier-123';

/**
 * Makes the next `AuthRequest` answer `promptAsync` with `result`.
 *
 * @param result What the browser returns, or an `Error` to throw.
 * @returns The mock `promptAsync`, to check how it was called.
 */
function browserReturns(result: object | Error) {
  const promptAsync = jest.fn(async () => {
    if (result instanceof Error)
      throw result;
    return result;
  });
  jest.mocked(AuthRequest).mockImplementation(
    () => ({ promptAsync, codeVerifier: VERIFIER }) as unknown as AuthRequest,
  );
  return promptAsync;
}

/**
 * Fake server for `POST /auth/google/session`.
 *
 * @param status HTTP status to answer, or `null` to simulate a network error.
 * @returns The recorded request bodies and a client that uses the fake server.
 */
function fakeServer(status: number | null) {
  const bodies: unknown[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const request = input as Request;
    bodies.push({ url: request.url, body: await request.json() });
    if (status === null)
      throw new TypeError('Network request failed');
    const body = status === 200 ? SESSION : { message: 'error' };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { bodies, api: createApiClient(BASE_URL, () => null, { fetchImpl }) };
}

const success = { type: 'success', params: { code: 'one-time', state: 's' } };

describe('signInWithGoogle', () => {
  beforeEach(() => AsyncStorage.clear());

  test('opens the server with PKCE and the app redirect URI, then stores the session', async () => {
    const promptAsync = browserReturns(success);
    const { bodies, api } = fakeServer(200);

    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({
      type: 'success',
      session: SESSION,
    });

    expect(AuthRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectUri: GOOGLE_REDIRECT_URI,
        usePKCE: true,
        codeChallengeMethod: 'S256',
        responseType: 'code',
      }),
    );
    expect(promptAsync).toHaveBeenCalledWith({
      authorizationEndpoint: `${BASE_URL}/auth/google`,
    });
    expect(bodies).toEqual([
      {
        url: `${BASE_URL}/auth/google/session`,
        body: { code: 'one-time', codeVerifier: VERIFIER },
      },
    ]);
    await expect(loadSession()).resolves.toEqual(SESSION);
  });

  test.each(['cancel', 'dismiss', 'locked'])('reports a cancel when the browser says %s', async (type) => {
    browserReturns({ type });
    const { bodies, api } = fakeServer(200);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({ type: 'cancel' });
    expect(bodies).toEqual([]);
  });

  test('reports a cancel when the user refuses at Google', async () => {
    browserReturns({ type: 'error', params: { error: 'access_denied' } });
    const { api } = fakeServer(200);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({ type: 'cancel' });
  });

  test.each([
    ['account_exists', strings.googleAccountExists],
    ['email_not_verified', strings.googleEmailNotVerified],
    ['server_error', strings.googleFailed],
  ])('explains the server error %s', async (error, message) => {
    browserReturns({ type: 'error', params: { error } });
    const { bodies, api } = fakeServer(200);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({ type: 'error', message });
    expect(bodies).toEqual([]);
  });

  test('fails when the state does not match', async () => {
    // expo-auth-session returns an error without `params.error` in that case.
    browserReturns({ type: 'error', params: { code: 'one-time', state: 'other' } });
    const { bodies, api } = fakeServer(200);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({
      type: 'error',
      message: strings.googleFailed,
    });
    expect(bodies).toEqual([]);
  });

  test('fails when the browser cannot open', async () => {
    browserReturns(new Error('no browser'));
    const { api } = fakeServer(200);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({
      type: 'error',
      message: strings.googleFailed,
    });
  });

  test('fails when the server refuses the code', async () => {
    browserReturns(success);
    const { api } = fakeServer(400);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({
      type: 'error',
      message: strings.googleFailed,
    });
    await expect(loadSession()).resolves.toBeNull();
  });

  test('says the server cannot be reached', async () => {
    browserReturns(success);
    const { api } = fakeServer(null);
    await expect(signInWithGoogle(api, BASE_URL)).resolves.toEqual({
      type: 'error',
      message: strings.serverUnreachable,
    });
  });
});

describe('isGoogleReturnLink', () => {
  test.each([
    'area://auth/google?state=s&code=c',
    'area://auth/google',
    'area:///auth/google?error=access_denied',
    '/auth/google?state=s',
  ])('recognizes %s', (path) => {
    expect(isGoogleReturnLink(path)).toBe(true);
  });

  test.each(['area://login', '/auth/googlex', '/settings', 'https://area.example.com/auth/google'])(
    'leaves %s to the router',
    (path) => {
      expect(isGoogleReturnLink(path)).toBe(false);
    },
  );
});
