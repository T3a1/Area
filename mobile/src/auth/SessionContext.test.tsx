import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { SERVER_ADDRESS_KEY } from '../config/serverAddress';
import { loadSession, saveSession } from './session';
import { SessionProvider, useSession } from './SessionContext';

const SESSION = { token: 'abc', expiresAt: '2999-01-01T00:00:00.000Z' };

/**
 * Shows whether a session is present and sends one authenticated request on press.
 *
 * @returns A status text and a button.
 */
function Probe() {
  const { ready, session, api } = useSession();
  if (!ready)
    return null;
  return (
    <>
      <Text>{session === null ? 'signed out' : 'signed in'}</Text>
      <Pressable accessibilityRole="button" onPress={() => void api?.GET('/workflows')}>
        <Text>load</Text>
      </Pressable>
    </>
  );
}

describe('SessionProvider', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, 'https://area.example.com');
    await saveSession(SESSION);
  });

  afterEach(() => jest.restoreAllMocks());

  test('forgets the session when the server rejects its token', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 401 }));
    const user = userEvent.setup();
    await render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    expect(await screen.findByText('signed in')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'load' }));

    expect(await screen.findByText('signed out')).toBeOnTheScreen();
    expect(await loadSession()).toBeNull();
  });

  test('keeps the session on other errors', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 500 }));
    const user = userEvent.setup();
    await render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    expect(await screen.findByText('signed in')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'load' }));

    expect(screen.getByText('signed in')).toBeOnTheScreen();
    expect(await loadSession()).toEqual(SESSION);
  });
});
