import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { signInWithGoogle } from '../auth/googleSignIn';
import { loadSession } from '../auth/session';
import { strings } from '../i18n';
import { LoginScreen } from './LoginScreen';

jest.mock('../auth/googleSignIn', () => ({ signInWithGoogle: jest.fn() }));

const BASE_URL = 'https://area.example.com';
const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse-1';
const SESSION = { token: 'abc', expiresAt: '2999-01-01T00:00:00.000Z' };

/**
 * Fake server that answers every request the same way.
 *
 * @param status HTTP status to answer, or `null` to simulate a network error.
 * @returns The recorded requests and a client that uses the fake server.
 */
function fakeServer(status: number | null) {
  const requests: Request[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    requests.push(input as Request);
    if (status === null)
      throw new TypeError('Network request failed');
    const body = status === 200 ? SESSION : { message: 'error' };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { requests, api: createApiClient(BASE_URL, () => null, { fetchImpl }) };
}

/**
 * Renders the screen with mock callbacks.
 *
 * @param status Status the fake server answers, or `null` for a network error.
 * @returns The recorded requests and the mock callbacks.
 */
async function renderScreen(status: number | null) {
  const { requests, api } = fakeServer(status);
  const callbacks = {
    onLoggedIn: jest.fn(),
    onGoToRegister: jest.fn(),
    onChangeServer: jest.fn(),
  };
  await render(<LoginScreen api={api} serverAddress={BASE_URL} {...callbacks} />);
  return { requests, ...callbacks };
}

/**
 * Types the email and the password, then presses the sign-in button.
 *
 * @param email Email to type.
 * @param password Password to type.
 */
async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(strings.emailLabel), email);
  if (password !== '')
    await user.type(screen.getByLabelText(strings.passwordLabel), password);
  await user.press(screen.getByRole('button', { name: strings.signIn }));
}

describe('LoginScreen', () => {
  beforeEach(() => AsyncStorage.clear());

  test('signs in, stores the session and reports it', async () => {
    const { requests, onLoggedIn } = await renderScreen(200);

    await fillAndSubmit(` ${EMAIL} `, PASSWORD);

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('POST');
    expect(requests[0].url).toBe(`${BASE_URL}/auth/login`);
    expect(await requests[0].json()).toEqual({ email: EMAIL, password: PASSWORD });
    expect(onLoggedIn).toHaveBeenCalledWith(SESSION);
    expect(await loadSession()).toEqual(SESSION);
  });

  test.each([
    ['an invalid email', 'not-an-email', PASSWORD, strings.emailInvalid],
    ['an empty password', EMAIL, '', strings.passwordRequired],
  ])('rejects %s without calling the server', async (_name, email, password, message) => {
    const { requests } = await renderScreen(200);

    await fillAndSubmit(email, password);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(requests).toHaveLength(0);
  });

  test.each([
    [401, strings.loginInvalidCredentials],
    [403, strings.loginNotConfirmed],
    [500, strings.serverUnreachable],
    [null, strings.serverUnreachable],
  ])('shows an error when the server answers %p', async (status, message) => {
    const { onLoggedIn } = await renderScreen(status);

    await fillAndSubmit(EMAIL, PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(onLoggedIn).not.toHaveBeenCalled();
    expect(await loadSession()).toBeNull();
  });

  test('shows an error when the session cannot be stored', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    const { onLoggedIn } = await renderScreen(200);

    await fillAndSubmit(EMAIL, PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.sessionSaveFailed);
    expect(onLoggedIn).not.toHaveBeenCalled();
  });

  test('shows the server and leads to the server and register screens', async () => {
    const user = userEvent.setup();
    const { onChangeServer, onGoToRegister } = await renderScreen(200);
    const chip = `area.example.com · ${strings.change}`;

    await user.press(screen.getByRole('button', { name: chip }));
    await user.press(screen.getByRole('button', { name: strings.registerTitle }));

    expect(onChangeServer).toHaveBeenCalledTimes(1);
    expect(onGoToRegister).toHaveBeenCalledTimes(1);
  });

  describe('Continue with Google', () => {
    test('signs in and reports the session', async () => {
      jest.mocked(signInWithGoogle).mockResolvedValueOnce({ type: 'success', session: SESSION });
      const user = userEvent.setup();
      const { onLoggedIn } = await renderScreen(200);

      await user.press(screen.getByRole('button', { name: strings.continueWithGoogle }));

      expect(signInWithGoogle).toHaveBeenCalledWith(expect.anything(), BASE_URL);
      expect(onLoggedIn).toHaveBeenCalledWith(SESSION);
    });

    test('shows the error message', async () => {
      jest.mocked(signInWithGoogle).mockResolvedValueOnce({
        type: 'error',
        message: strings.googleAccountExists,
      });
      const user = userEvent.setup();
      const { onLoggedIn } = await renderScreen(200);

      await user.press(screen.getByRole('button', { name: strings.continueWithGoogle }));

      expect(await screen.findByRole('alert')).toHaveTextContent(strings.googleAccountExists);
      expect(onLoggedIn).not.toHaveBeenCalled();
    });

    test('stays quiet on a cancel', async () => {
      jest.mocked(signInWithGoogle).mockResolvedValueOnce({ type: 'cancel' });
      const user = userEvent.setup();
      const { onLoggedIn } = await renderScreen(200);

      await user.press(screen.getByRole('button', { name: strings.continueWithGoogle }));

      expect(screen.queryByRole('alert')).toBeNull();
      expect(onLoggedIn).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: strings.continueWithGoogle })).toBeEnabled();
    });
  });
});
