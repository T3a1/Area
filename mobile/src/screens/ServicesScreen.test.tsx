import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { LOGO_TEST_ID } from '../components/ServiceLogo';
import { strings } from '../i18n';
import { service } from '../workflows/fixtures';
import { GRID_TEST_ID, ServicesScreen } from './ServicesScreen';

// No navigator in these tests: the screen counts as focused once, when it is shown.
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

const BASE_URL = 'https://area.example.com';
const TOKEN = 'abc';

/** Answer of the fake server: a status and a JSON body, or `null` for a network error. */
type Answer = { status: number; body?: unknown } | null;

/**
 * Body of `GET /about.json`.
 *
 * @param services Services the server knows.
 * @returns The body.
 */
function aboutBody(services: ReturnType<typeof service>[]) {
  return { client: { host: '10.0.0.1' }, server: { current_time: 0, services } };
}

const GITHUB = service('github', 'GitHub', true);
const GMAIL = service('gmail', 'Gmail', true);
const TIMER = service('timer', 'Timer');

/** A server with GitHub (connected), Gmail (not connected) and Timer (no account). */
const DEFAULT_ANSWERS: Record<string, Answer> = {
  '/about.json': { status: 200, body: aboutBody([GITHUB, GMAIL, TIMER]) },
  '/subscriptions': {
    status: 200,
    body: [{ service: 'github', createdAt: '2026-12-01T00:00:00.000Z' }],
  },
};

/**
 * Renders the screen on a fake server.
 *
 * @param answer Returns the answer for a path; the default server otherwise.
 * @param onOpenService Called when a card is pressed.
 */
async function renderScreen(
  answer: (path: string) => Answer | undefined = () => undefined,
  onOpenService: (name: string) => void = jest.fn(),
) {
  const fetchImpl: typeof fetch = async (input) => {
    const path = new URL((input as Request).url).pathname;
    const own = answer(path);
    const result = own === undefined ? DEFAULT_ANSWERS[path] : own;
    if (result === null)
      throw new TypeError('Network request failed');
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  const api = createApiClient(BASE_URL, () => TOKEN, { fetchImpl });
  await render(
    <ServicesScreen api={api} serverAddress={BASE_URL} token={TOKEN} onOpenService={onOpenService} />,
  );
}

describe('ServicesScreen', () => {
  test('lists the services of the server with their connection status', async () => {
    await renderScreen();

    expect(await screen.findByText('GitHub')).toBeOnTheScreen();
    expect(screen.getByText('Gmail')).toBeOnTheScreen();
    expect(screen.getByText('Timer')).toBeOnTheScreen();
    expect(screen.getAllByText(strings.serviceConnected)).toHaveLength(1);
    expect(screen.getAllByText(strings.serviceToConnect)).toHaveLength(1);
  });

  test('loads the logos from the server with the session token', async () => {
    await renderScreen();

    const logos = await screen.findAllByTestId(LOGO_TEST_ID, { includeHiddenElements: true });
    expect(logos[0]).toHaveProp('source', {
      uri: `${BASE_URL}/static/services/github.png`,
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  });

  test('opens the service of the pressed card', async () => {
    const user = userEvent.setup();
    const onOpenService = jest.fn();
    await renderScreen(undefined, onOpenService);

    await user.press(await screen.findByRole('button', { name: /^Gmail, / }));

    expect(onOpenService).toHaveBeenCalledWith('gmail');
  });

  test('shows the error and loads again on retry', async () => {
    const user = userEvent.setup();
    let fail = true;
    await renderScreen((path) => (fail && path === '/subscriptions' ? { status: 500 } : undefined));

    expect(await screen.findByText(strings.servicesLoadFailed)).toBeOnTheScreen();

    fail = false;
    await user.press(screen.getByRole('button', { name: strings.retry }));

    expect(await screen.findByText('GitHub')).toBeOnTheScreen();
    expect(screen.queryByText(strings.servicesLoadFailed)).not.toBeOnTheScreen();
  });

  test('says when the server cannot be reached', async () => {
    await renderScreen(() => null);

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();
  });

  test('pull-to-refresh keeps the grid and shows the error when it fails', async () => {
    let offline = false;
    await renderScreen(() => (offline ? null : undefined));
    await screen.findByText('GitHub');

    offline = true;
    // What pulling the grid down does.
    await fireEvent(screen.getByTestId(GRID_TEST_ID), 'refresh');

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();
    expect(screen.getByText('GitHub')).toBeOnTheScreen();
  });
});
