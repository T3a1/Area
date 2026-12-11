import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearSession, loadSession, saveSession, SESSION_KEY } from './session';

const NOW = new Date('2026-12-11T12:00:00.000Z');
const SESSION = { token: 'abc', expiresAt: '2026-12-18T12:00:00.000Z' };

describe('session storage', () => {
  beforeEach(() => AsyncStorage.clear());

  test('loads the saved session', async () => {
    await saveSession(SESSION);

    expect(await loadSession(NOW)).toEqual(SESSION);
  });

  test('returns null when no session is stored', async () => {
    expect(await loadSession(NOW)).toBeNull();
  });

  test('returns null once the session has expired', async () => {
    await saveSession(SESSION);

    expect(await loadSession(new Date('2026-12-18T12:00:00.000Z'))).toBeNull();
    expect(await loadSession(new Date('2026-12-19T12:00:00.000Z'))).toBeNull();
  });

  test.each([
    ['not JSON', 'not json'],
    ['JSON null', 'null'],
    ['missing token', JSON.stringify({ expiresAt: SESSION.expiresAt })],
    ['empty token', JSON.stringify({ token: '', expiresAt: SESSION.expiresAt })],
    ['missing expiry', JSON.stringify({ token: 'abc' })],
    ['invalid expiry', JSON.stringify({ token: 'abc', expiresAt: 'tomorrow' })],
  ])('returns null for a corrupted value (%s)', async (_name, stored) => {
    await AsyncStorage.setItem(SESSION_KEY, stored);

    expect(await loadSession(NOW)).toBeNull();
  });

  test('clears the session', async () => {
    await saveSession(SESSION);
    await clearSession();

    expect(await loadSession(NOW)).toBeNull();
  });
});
