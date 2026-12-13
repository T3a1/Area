import { AuthRequest, CodeChallengeMethod, ResponseType } from 'expo-auth-session';
import type { ApiClient } from '../api/client';
import { strings } from '../i18n';
import { saveSession, type Session } from './session';

/**
 * Where the server sends the browser back after Google. Fixed by the server allow list
 * (`AUTH_RETURN_URLS`, ADR-0018) and by the `scheme` of `app.json`.
 */
export const GOOGLE_REDIRECT_URI = 'area://auth/google';

/** `AuthRequest` needs a client ID; the server ignores it (it holds the Google one). */
const CLIENT_ID = 'area-android';

/** Message for each `error` the server can send back; any other value means it failed. */
const GOOGLE_ERRORS: Record<string, string> = {
  account_exists: strings.googleAccountExists,
  email_not_verified: strings.googleEmailNotVerified,
};

/** Outcome of a Google sign-in. `cancel`: the user closed the browser or refused at Google. */
export type GoogleSignInResult =
  | { type: 'success'; session: Session }
  | { type: 'cancel' }
  | { type: 'error'; message: string };

/**
 * Signs in with Google through the server (ADR-0018): opens `GET /auth/google` in a Custom Tab
 * with PKCE (S256) and a random `state`, checks the `state` on return, then trades the one-time
 * code for a session with `POST /auth/google/session` and stores it.
 *
 * @param api Client of the configured server.
 * @param serverAddress Server address, without trailing slash.
 * @returns The stored session, a cancel, or the message to show.
 */
export async function signInWithGoogle(
  api: ApiClient,
  serverAddress: string,
): Promise<GoogleSignInResult> {
  const request = new AuthRequest({
    clientId: CLIENT_ID,
    redirectUri: GOOGLE_REDIRECT_URI,
    responseType: ResponseType.Code,
    usePKCE: true,
    codeChallengeMethod: CodeChallengeMethod.S256,
    scopes: [],
  });
  let code: string;
  try {
    const result = await request.promptAsync({
      authorizationEndpoint: `${serverAddress}/auth/google`,
    });
    if (result.type !== 'success' && result.type !== 'error')
      return { type: 'cancel' };
    if (result.type === 'error') {
      const reason = result.params.error ?? '';
      if (reason === 'access_denied')
        return { type: 'cancel' };
      return { type: 'error', message: GOOGLE_ERRORS[reason] ?? strings.googleFailed };
    }
    code = result.params.code ?? '';
  } catch {
    return { type: 'error', message: strings.googleFailed };
  }
  if (code === '' || request.codeVerifier === undefined)
    return { type: 'error', message: strings.googleFailed };
  return createSession(api, code, request.codeVerifier);
}

/**
 * Trades the one-time code for a session and stores it.
 *
 * @param api Client of the configured server.
 * @param code One-time code from the return URL.
 * @param codeVerifier PKCE verifier of the request that got `code`.
 * @returns The stored session, or the message to show.
 */
async function createSession(
  api: ApiClient,
  code: string,
  codeVerifier: string,
): Promise<GoogleSignInResult> {
  let session: Session;
  try {
    const { data } = await api.POST('/auth/google/session', { body: { code, codeVerifier } });
    if (data === undefined)
      return { type: 'error', message: strings.googleFailed };
    session = data;
  } catch {
    return { type: 'error', message: strings.serverUnreachable };
  }
  try {
    await saveSession(session);
  } catch {
    return { type: 'error', message: strings.sessionSaveFailed };
  }
  return { type: 'success', session };
}

/**
 * Tells whether a link opened in the app is the browser coming back from Google. The sign-in
 * reads it itself, so the router must not open it as a screen.
 *
 * @param path Link received by the app, e.g. `area://auth/google?state=…&code=…`.
 * @returns `true` for `area://auth/google` and `/auth/google`, with or without query.
 */
export function isGoogleReturnLink(path: string): boolean {
  return /^(area:\/\/\/?|\/)auth\/google(\?|$)/.test(path);
}
