import { render, screen, userEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import { service } from '../workflows/fixtures';
import { ServiceDetailScreen } from './ServiceDetailScreen';

const BASE_URL = 'https://area.example.com';
/** Size and system bars of a phone, for the safe area. */
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 24, right: 0, bottom: 0, left: 0 },
};
const TOKEN = 'abc';

/** Answer of the fake server: a status and a JSON body, or `null` for a network error. */
type Answer = { status: number; body?: unknown } | null;

/**
 * Builds an action or a reaction as `GET /about.json` describes it.
 *
 * @param name Node id.
 * @param displayName Human name.
 * @param description What it does.
 * @returns The node, with no params.
 */
function node(name: string, displayName: string, description: string) {
  const empty = { type: 'object' as const, properties: {} };
  return { name, display_name: displayName, description, params: empty, output: empty };
}

const GITHUB = {
  ...service('github', 'GitHub', true),
  actions: [node('new_issue', 'New issue', 'A new issue is opened in a repository.')],
  reactions: [node('create_comment', 'Comment', 'Adds a comment to an issue.')],
};
const TIMER = {
  ...service('timer', 'Timer'),
  actions: [node('every_day', 'Every day', 'At a time of the day.')],
};

/**
 * Renders the screen of a service on a fake server that knows GitHub and Timer.
 *
 * @param name Id of the service to show.
 * @param options.subscribed Services the user is subscribed to; none by default.
 * @param options.answer Returns the answer for a path, to replace the default server.
 * @param options.onBack Called by the back button.
 */
async function renderScreen(
  name: string,
  {
    subscribed = [],
    answer = () => undefined,
    onBack = jest.fn(),
  }: {
    subscribed?: string[];
    answer?: (path: string) => Answer | undefined;
    onBack?: () => void;
  } = {},
) {
  const defaults: Record<string, Answer> = {
    '/about.json': {
      status: 200,
      body: { client: { host: '10.0.0.1' }, server: { current_time: 0, services: [GITHUB, TIMER] } },
    },
    '/subscriptions': {
      status: 200,
      body: subscribed.map((s) => ({ service: s, createdAt: '2026-12-01T00:00:00.000Z' })),
    },
  };
  const fetchImpl: typeof fetch = async (input) => {
    const path = new URL((input as Request).url).pathname;
    const own = answer(path);
    const result = own === undefined ? defaults[path] : own;
    if (result === null)
      throw new TypeError('Network request failed');
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  const api = createApiClient(BASE_URL, () => TOKEN, { fetchImpl });
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ServiceDetailScreen api={api} serverAddress={BASE_URL} token={TOKEN} name={name} onBack={onBack} />
    </SafeAreaProvider>,
  );
}

describe('ServiceDetailScreen', () => {
  test('shows the name, the actions and the reactions of the service', async () => {
    await renderScreen('github');

    expect(await screen.findByRole('header', { name: 'GitHub' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: strings.serviceActions.toUpperCase() })).toBeOnTheScreen();
    expect(screen.getByText('New issue')).toBeOnTheScreen();
    expect(screen.getByText('A new issue is opened in a repository.')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: strings.serviceReactions.toUpperCase() })).toBeOnTheScreen();
    expect(screen.getByText('Comment')).toBeOnTheScreen();
  });

  test('says when the service is not connected yet', async () => {
    await renderScreen('github');

    expect(await screen.findByText(strings.serviceToConnect)).toBeOnTheScreen();
  });

  test('says when the service is connected', async () => {
    await renderScreen('github', { subscribed: ['github'] });

    expect(await screen.findByText(strings.serviceConnected)).toBeOnTheScreen();
  });

  test('shows no status and no empty section for a service without account', async () => {
    await renderScreen('timer');

    expect(await screen.findByText('Every day')).toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceConnected)).not.toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceToConnect)).not.toBeOnTheScreen();
    expect(screen.queryByText(strings.serviceReactions.toUpperCase())).not.toBeOnTheScreen();
  });

  test('says when the server does not know the service', async () => {
    await renderScreen('spotify');

    expect(await screen.findByText(strings.serviceNotFound)).toBeOnTheScreen();
  });

  test('shows the error and loads again on retry', async () => {
    const user = userEvent.setup();
    let offline = true;
    await renderScreen('github', { answer: () => (offline ? null : undefined) });

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();

    offline = false;
    await user.press(screen.getByRole('button', { name: strings.retry }));

    expect(await screen.findByRole('header', { name: 'GitHub' })).toBeOnTheScreen();
  });

  test('goes back with the back button', async () => {
    const user = userEvent.setup();
    const onBack = jest.fn();
    await renderScreen('github', { onBack });

    await screen.findByRole('header', { name: 'GitHub' });
    await user.press(screen.getByRole('button', { name: strings.back }));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
