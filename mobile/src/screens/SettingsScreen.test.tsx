import { render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import { SettingsScreen } from './SettingsScreen';

const ADDRESS = 'https://area.example.com';
const TOKEN = 'abc';
const USER = { id: 'u1', email: 'camille@example.com', createdAt: '2026-12-01T00:00:00.000Z' };

/** Answer of the fake server: a status and a JSON body, or `null` for a network error. */
type Answer = { status: number; body?: unknown } | null;

/**
 * Renders the screen with a fake server.
 *
 * @param options.answer Answer of the fake server to `GET /me`; the user by default.
 * @param options.signingOut `true` while the sign-out request runs.
 * @returns The recorded requests and the sign-out mock.
 */
async function renderScreen({
  answer = { status: 200, body: USER },
  signingOut = false,
}: { answer?: Answer; signingOut?: boolean } = {}) {
  const requests: Request[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    requests.push(input as Request);
    if (answer === null)
      throw new TypeError('Network request failed');
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  const api = createApiClient(ADDRESS, () => TOKEN, { fetchImpl });
  const onSignOut = jest.fn();
  await render(
    <SettingsScreen
      api={api}
      serverAddress={ADDRESS}
      version="1.2.3"
      signingOut={signingOut}
      onSignOut={onSignOut}
    />,
  );
  return { requests, onSignOut };
}

describe('SettingsScreen', () => {
  test('shows the account from the server', async () => {
    const { requests } = await renderScreen();

    expect(await screen.findByText('camille@example.com')).toBeOnTheScreen();
    expect(screen.getByText('camille')).toBeOnTheScreen();
    // Initials are decorative: hidden from screen readers.
    expect(screen.getByText('CA', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(requests[0].url).toBe(`${ADDRESS}/me`);
    expect(requests[0].headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
  });

  test('says when the account cannot be loaded', async () => {
    await renderScreen({ answer: { status: 401 } });

    expect(await screen.findByText(strings.accountLoadFailed)).toBeOnTheScreen();
  });

  test('says when the server cannot be reached', async () => {
    await renderScreen({ answer: null });

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();
  });

  test('shows the server address and the app version', async () => {
    await renderScreen();

    expect(screen.getByRole('header', { name: strings.settingsTitle })).toBeOnTheScreen();
    expect(screen.getByText(strings.serverAddressTitle)).toBeOnTheScreen();
    expect(screen.getByText(ADDRESS)).toBeOnTheScreen();
    expect(screen.getByText(`${strings.appVersion} 1.2.3`)).toBeOnTheScreen();
    expect(await screen.findByText('camille@example.com')).toBeOnTheScreen();
  });

  test('signs out from the button', async () => {
    const user = userEvent.setup();
    const { onSignOut } = await renderScreen();

    await user.press(screen.getByRole('button', { name: strings.signOut }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('camille@example.com')).toBeOnTheScreen();
  });

  test('ignores presses while signing out', async () => {
    const user = userEvent.setup();
    const { onSignOut } = await renderScreen({ signingOut: true });

    const button = screen.getByRole('button', { name: strings.signOut });
    await user.press(button);

    expect(button).toBeBusy();
    expect(onSignOut).not.toHaveBeenCalled();
    expect(await screen.findByText('camille@example.com')).toBeOnTheScreen();
  });
});
