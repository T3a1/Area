import type { GoogleErrorKey } from './authErrors.ts'

// Google sign-in (ADR-0018): the server is the OIDC client, the web client only proves with PKCE
// that the one-time code it gets back is for the sign-in it started.

// What the start keeps until the browser comes back: a full page load sits in between.
export type GoogleAttempt = { state: string; codeVerifier: string }

export const googleReturnPath = '/auth/google'
const storageKey = 'area.googleSignIn'

export function base64url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// 32 random bytes give 43 characters, the shortest code verifier RFC 7636 allows.
export function randomValue(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

export async function codeChallenge(codeVerifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier))
  return base64url(new Uint8Array(digest))
}

export function googleStartUrl(baseUrl: string, redirectUri: string, state: string, challenge: string): string {
  const query = new URLSearchParams({
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })
  return `${baseUrl}/auth/google?${query}`
}

// The `error` values listed for GET /auth/google; anything else is the server's fault.
export function googleErrorKey(error: string): GoogleErrorKey {
  if (error === 'access_denied') return 'googleCancelled'
  if (error === 'account_exists') return 'googleAccountExists'
  if (error === 'email_not_verified') return 'googleEmailNotVerified'
  return 'server'
}

// Reads the return address query. A `state` that is not the one this tab sent means the answer
// belongs to another attempt (or to someone else): it is refused before the code is used.
export function readGoogleReturn(
  query: URLSearchParams,
  attempt: GoogleAttempt | null,
): { code: string; codeVerifier: string } | { error: GoogleErrorKey } {
  if (!attempt || query.get('state') !== attempt.state) return { error: 'googleExpired' }
  const error = query.get('error')
  if (error) return { error: googleErrorKey(error) }
  const code = query.get('code')
  if (!code) return { error: 'googleExpired' }
  return { code, codeVerifier: attempt.codeVerifier }
}

export function parseAttempt(raw: string | null): GoogleAttempt | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { state, codeVerifier } = value as Record<string, unknown>
    if (typeof state !== 'string' || state === '' || typeof codeVerifier !== 'string' || codeVerifier === '') return null
    return { state, codeVerifier }
  } catch {
    return null
  }
}

// sessionStorage: the attempt stays in this tab and is gone when it closes.
export function saveAttempt(attempt: GoogleAttempt): void {
  sessionStorage.setItem(storageKey, JSON.stringify(attempt))
}

// Single use: read and removed together, so a reloaded return page cannot send the code twice.
export function takeAttempt(): GoogleAttempt | null {
  try {
    const attempt = parseAttempt(sessionStorage.getItem(storageKey))
    sessionStorage.removeItem(storageKey)
    return attempt
  } catch {
    return null
  }
}
