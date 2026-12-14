import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { loadSession, saveSession } from './auth/session';
import { SERVER_ADDRESS_KEY } from './config/serverAddress';
import { strings } from './i18n';
import { service } from './workflows/fixtures';

const ADDRESS = 'https://area.example.com';
const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse-1';
const SESSION = { token: 'abc', expiresAt: '2999-01-01T00:00:00.000Z' };
const USER = { id: 'u1', email: EMAIL, createdAt: '2026-12-01T00:00:00.000Z' };
const ABOUT = {
  client: { host: '10.0.0.1' },
  server: { current_time: 0, services: [service('github', 'GitHub', true)] },
};

/** Requests seen by the fake server, in order. */
let requests: Request[];

/**
 * Replaces the global `fetch` with a fake server.
 *
 * @param answer Returns the status and JSON body for a request path.
 */
function fakeServer(answer: (path: string) => { status: number; body?: unknown }) {
  requests = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const request = input as Request;
    requests.push(request);
    const { status, body } = answer(new URL(request.url).pathname);
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

/**
 * Renders the real `app/` routes.
 *
 * @returns The router test helpers.
 */
function renderApp() {
  return renderRouter('./app');
}

describe('navigation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    fakeServer((path) => {
      if (path === '/me')
        return { status: 200, body: USER };
      return { status: 200, body: path === '/workflows' ? [] : {} };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  test('asks for the server address on first start, then shows login', async () => {
    const user = userEvent.setup();
    const app = await renderApp();

    expect(await screen.findByLabelText(strings.serverAddressLabel)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/server');

    await user.type(screen.getByLabelText(strings.serverAddressLabel), ADDRESS);
    await user.press(screen.getByRole('button', { name: strings.save }));

    expect(await screen.findByRole('header', { name: strings.loginTitle })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/login');
  });

  test('shows login when a server is set but no session', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    const app = await renderApp();

    expect(await screen.findByRole('header', { name: strings.loginTitle })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/login');
  });

  test('opens the workflows directly with a stored session', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    await saveSession(SESSION);
    const app = await renderApp();

    expect(await screen.findByRole('header', { name: strings.workflowsTitle })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
  });

  test('switches tabs, and back goes from settings to the workflows', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    await saveSession(SESSION);
    const user = userEvent.setup();
    const app = await renderApp();

    const workflowsTab = await screen.findByRole('tab', { name: strings.workflowsTitle });
    expect(workflowsTab).toBeSelected();

    await user.press(screen.getByRole('tab', { name: strings.settingsTitle }));
    expect(await screen.findByRole('header', { name: strings.settingsTitle })).toBeOnTheScreen();
    expect(screen.getByText(ADDRESS)).toBeOnTheScreen();
    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: strings.settingsTitle })).toBeSelected();
    expect(app.getPathname()).toBe('/settings');

    // What the Android back button does.
    await act(() => router.back());

    expect(app.getPathname()).toBe('/');
    expect(screen.getByRole('tab', { name: strings.workflowsTitle })).toBeSelected();
    expect(router.canGoBack()).toBe(false);
  });

  test('opens the services tab, then a service, then goes back', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    await saveSession(SESSION);
    fakeServer((path) => {
      if (path === '/about.json')
        return { status: 200, body: ABOUT };
      return { status: 200, body: path === '/me' ? USER : [] };
    });
    const user = userEvent.setup();
    const app = await renderApp();

    await user.press(await screen.findByRole('tab', { name: strings.servicesTitle }));

    expect(await screen.findByRole('header', { name: strings.servicesTitle })).toBeOnTheScreen();
    expect(await screen.findByText('GitHub')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: strings.servicesTitle })).toBeSelected();
    expect(app.getPathname()).toBe('/services');

    await user.press(screen.getByRole('button', { name: /^GitHub, / }));

    expect(await screen.findByRole('header', { name: 'GitHub' })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/service/github');

    const before = requests.filter((r) => r.url.endsWith('/subscriptions')).length;
    await user.press(screen.getByRole('button', { name: strings.back }));

    expect(await screen.findByRole('header', { name: strings.servicesTitle })).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/services');
    // Back on the tab, the grid loads the subscriptions again (a service may be connected now).
    await waitFor(() =>
      expect(requests.filter((r) => r.url.endsWith('/subscriptions')).length).toBeGreaterThan(before),
    );
  });

  test('goes to the workflows after login, and back to login after sign-out', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    fakeServer((path) => {
      if (path === '/auth/login')
        return { status: 200, body: SESSION };
      if (path === '/me')
        return { status: 200, body: USER };
      return path === '/workflows' ? { status: 200, body: [] } : { status: 204 };
    });
    const user = userEvent.setup();
    await renderApp();

    await user.type(await screen.findByLabelText(strings.emailLabel), EMAIL);
    await user.type(screen.getByLabelText(strings.passwordLabel), PASSWORD);
    await user.press(screen.getByRole('button', { name: strings.signIn }));
    expect(await screen.findByRole('header', { name: strings.workflowsTitle })).toBeOnTheScreen();
    expect(await screen.findByText(strings.workflowsEmptyTitle)).toBeOnTheScreen();
    // The first request after login already carries the new token.
    const list = requests.find((request) => request.url.endsWith('/workflows'));
    expect(list?.headers.get('Authorization')).toBe(`Bearer ${SESSION.token}`);

    await user.press(screen.getByRole('tab', { name: strings.settingsTitle }));
    await user.press(await screen.findByRole('button', { name: strings.signOut }));

    expect(await screen.findByRole('header', { name: strings.loginTitle })).toBeOnTheScreen();
    const logout = requests.find((request) => request.url.endsWith('/auth/logout'));
    expect(logout?.headers.get('Authorization')).toBe(`Bearer ${SESSION.token}`);
    expect(await loadSession()).toBeNull();
  });

  test('signs out locally when the server cannot be reached', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    await saveSession(SESSION);
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
    const user = userEvent.setup();
    await renderApp();

    await user.press(await screen.findByRole('tab', { name: strings.settingsTitle }));
    await user.press(await screen.findByRole('button', { name: strings.signOut }));

    expect(await screen.findByRole('header', { name: strings.loginTitle })).toBeOnTheScreen();
    expect(await loadSession()).toBeNull();
  });

  test('goes from login to register, to "check your inbox", then back to login', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    fakeServer(() => ({ status: 202 }));
    const user = userEvent.setup();
    const app = await renderApp();

    await user.press(await screen.findByRole('button', { name: strings.registerTitle }));
    expect(app.getPathname()).toBe('/register');

    await user.type(screen.getByLabelText(strings.emailLabel), EMAIL);
    await user.type(screen.getByLabelText(strings.passwordLabel), PASSWORD);
    await user.press(screen.getByRole('button', { name: strings.registerSubmit }));
    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/verify-email');

    await user.press(screen.getByRole('button', { name: strings.verifyEmailConfirmed }));

    expect(app.getPathname()).toBe('/login');
    expect(await screen.findByLabelText(strings.emailLabel)).toHaveDisplayValue(EMAIL);
  });

  test('forgets the session when the server address changes', async () => {
    await AsyncStorage.setItem(SERVER_ADDRESS_KEY, ADDRESS);
    const user = userEvent.setup();
    const app = await renderApp();

    await user.press(
      await screen.findByRole('button', { name: `area.example.com · ${strings.change}` }),
    );
    expect(app.getPathname()).toBe('/server');
    await saveSession(SESSION);

    const field = screen.getByLabelText(strings.serverAddressLabel);
    await user.clear(field);
    await user.type(field, 'https://other.example.com');
    await user.press(screen.getByRole('button', { name: strings.save }));

    expect(await screen.findByRole('header', { name: strings.loginTitle })).toBeOnTheScreen();
    expect(await loadSession()).toBeNull();
  });
});
