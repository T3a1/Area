import AsyncStorage from '@react-native-async-storage/async-storage';

// TODO : AsyncStorage is not encrypted: acceptable for the MVP, to move to expo-secure-store later.
export const SESSION_KEY = 'area.session';

/** Session returned by `POST /auth/login`. */
export type Session = {
  /** Bearer token. */
  token: string;
  /** Expiry date, ISO 8601. */
  expiresAt: string;
};

/**
 * Saves the session to storage.
 * @param session The session to save.
 */
export async function saveSession(session: Session): Promise<void> {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/**
 * Loads the session from storage.
 * @param now Current date; tests pass a fixed one.
 * @returns The session, or null if none is stored, it is unreadable or it has expired.
 */
export async function loadSession(now: Date = new Date()): Promise<Session | null> {
  const stored = await AsyncStorage.getItem(SESSION_KEY);
  if (stored === null)
    return null;
  let session: unknown;
  try {
    session = JSON.parse(stored);
  } catch {
    return null;
  }
  if (!isSession(session))
    return null;
  const expiresAt = Date.parse(session.expiresAt);
  if (Number.isNaN(expiresAt) || expiresAt <= now.getTime())
    return null;
  return session;
}

/** Removes the session from storage (sign out, or rejected by the server). */
export async function clearSession(): Promise<void> {
  await AsyncStorage.removeItem(SESSION_KEY);
}

/**
 * Checks the shape of a parsed value.
 * @param value Parsed JSON.
 * @returns Whether `value` has a string `token` and a string `expiresAt`.
 */
function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null)
    return false;
  const { token, expiresAt } = value as Record<string, unknown>;
  return typeof token === 'string' && token !== '' && typeof expiresAt === 'string';
}
