import type { components } from './schema.d.ts'

export type Session = components['schemas']['SessionDto']

const storageKey = 'area.session'

// Refuses anything that is not a session still valid at `now`, so a stale or edited value logs out.
export function parseSession(raw: string | null, now: Date): Session | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { token, expiresAt } = value as Record<string, unknown>
    if (typeof token !== 'string' || token === '' || typeof expiresAt !== 'string') return null
    const expires = Date.parse(expiresAt)
    if (Number.isNaN(expires) || expires <= now.getTime()) return null
    return { token, expiresAt }
  } catch {
    return null
  }
}

// localStorage can throw (private mode, blocked storage): the user is then simply logged out.
export function readSession(): Session | null {
  try {
    return parseSession(localStorage.getItem(storageKey), new Date())
  } catch {
    return null
  }
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(session))
  } catch {
    // Not persisted: the user has to log in again on the next page load.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(storageKey)
  } catch {
    // Nothing stored.
  }
}
