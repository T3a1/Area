import { render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import { RegisterScreen } from './RegisterScreen';

const BASE_URL = 'https://area.example.com';
const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse-1';

/**
 * Fake server that answers every request with the same status.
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
    return new Response(null, { status });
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
  const onRegistered = jest.fn();
  const onGoToLogin = jest.fn();
  await render(
    <RegisterScreen api={api} onRegistered={onRegistered} onGoToLogin={onGoToLogin} />,
  );
  return { requests, onRegistered, onGoToLogin };
}

/**
 * Types the email and the password, then presses the submit button.
 *
 * @param email Email to type.
 * @param password Password to type.
 */
async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(strings.emailLabel), email);
  await user.type(screen.getByLabelText(strings.passwordLabel), password);
  await user.press(screen.getByRole('button', { name: strings.registerSubmit }));
}

describe('RegisterScreen', () => {
  test('sends the email and the password, then reports the email', async () => {
    const { requests, onRegistered } = await renderScreen(202);

    await fillAndSubmit(` ${EMAIL} `, PASSWORD);

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('POST');
    expect(requests[0].url).toBe(`${BASE_URL}/auth/register`);
    expect(await requests[0].json()).toEqual({ email: EMAIL, password: PASSWORD });
    expect(onRegistered).toHaveBeenCalledWith(EMAIL);
  });

  test('rejects an invalid email without calling the server', async () => {
    const { requests, onRegistered } = await renderScreen(202);

    await fillAndSubmit('not-an-email', PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.emailInvalid);
    expect(requests).toHaveLength(0);
    expect(onRegistered).not.toHaveBeenCalled();
  });

  test('rejects a short password without calling the server', async () => {
    const { requests } = await renderScreen(202);

    await fillAndSubmit(EMAIL, 'short');

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.passwordTooShort);
    expect(requests).toHaveLength(0);
  });

  test.each([
    [400, strings.registerRejected],
    [500, strings.serverUnreachable],
    [null, strings.serverUnreachable],
  ])('shows an error when the server answers %p', async (status, message) => {
    const { onRegistered } = await renderScreen(status);

    await fillAndSubmit(EMAIL, PASSWORD);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(onRegistered).not.toHaveBeenCalled();
  });

  test('shows the length rule, then the strength of the password', async () => {
    const user = userEvent.setup();
    await renderScreen(202);
    expect(screen.getByText(strings.passwordMinLength)).toBeOnTheScreen();

    await user.type(screen.getByLabelText(strings.passwordLabel), 'abcdefGHIJ1!');

    expect(screen.getByText(strings.passwordExcellent)).toBeOnTheScreen();
  });

  test('goes to the login screen from the back button and the link', async () => {
    const user = userEvent.setup();
    const { onGoToLogin } = await renderScreen(202);

    await user.press(screen.getByRole('button', { name: strings.back }));
    await user.press(screen.getByRole('button', { name: strings.signIn }));

    expect(onGoToLogin).toHaveBeenCalledTimes(2);
  });
});
