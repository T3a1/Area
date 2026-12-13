import { render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { LOGO_TEST_ID } from '../components/ServiceLogo';
import { strings } from '../i18n';
import { service, workflow } from '../workflows/fixtures';
import { WorkflowsScreen } from './WorkflowsScreen';

const BASE_URL = 'https://area.example.com';
const TOKEN = 'abc';

/** Answer of the fake server: a status and a JSON body, or `null` for a network error. */
type Answer = { status: number; body?: unknown } | null;

/**
 * Fake server.
 *
 * @param answer Returns the answer for a request method and path.
 * @returns The recorded requests and a client that uses the fake server.
 */
function fakeServer(answer: (method: string, path: string) => Answer) {
  const requests: Request[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const request = input as Request;
    // The services request is not counted: the tests check the workflow requests.
    if (!request.url.endsWith('/about.json'))
      requests.push(request);
    const result = answer(request.method, new URL(request.url).pathname);
    if (result === null)
      throw new TypeError('Network request failed');
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { requests, api: createApiClient(BASE_URL, () => TOKEN, { fetchImpl }) };
}

/**
 * Renders the screen.
 *
 * @param answer Answers of the fake server, except `GET /about.json`.
 * @param about Answer to `GET /about.json`; the server knows no service by default.
 * @returns The recorded requests and the sign-out mock.
 */
async function renderScreen(
  answer: (method: string, path: string) => Answer,
  about: Answer = { status: 200, body: aboutBody([]) },
) {
  const { requests, api } = fakeServer((method, path) =>
    path === '/about.json' ? about : answer(method, path),
  );
  const onSignOut = jest.fn();
  await render(
    <WorkflowsScreen
      api={api}
      serverAddress={BASE_URL}
      token={TOKEN}
      signingOut={false}
      onSignOut={onSignOut}
    />,
  );
  return { requests, onSignOut };
}

/**
 * Body of `GET /about.json`.
 *
 * @param services Services the server knows.
 * @returns The body.
 */
function aboutBody(services: ReturnType<typeof service>[]) {
  return { client: { host: '10.0.0.1' }, server: { current_time: 0, services } };
}

const TRIAGE = workflow({ id: 'w1', name: 'Bug triage', enabled: true });
const BRIEF = workflow({ id: 'w2', name: 'Morning brief', enabled: false, trigger: 'timer' });

describe('WorkflowsScreen', () => {
  test('lists the workflows from the server', async () => {
    const { requests } = await renderScreen(() => ({ status: 200, body: [TRIAGE, BRIEF] }));

    expect(await screen.findByText('Bug triage')).toBeOnTheScreen();
    expect(screen.getByText('Morning brief')).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Bug triage' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Morning brief' })).not.toBeChecked();
    expect(requests[0].method).toBe('GET');
    expect(requests[0].url).toBe(`${BASE_URL}/workflows`);
    expect(requests[0].headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
  });

  test('explains what a workflow is when there is none', async () => {
    await renderScreen(() => ({ status: 200, body: [] }));

    expect(await screen.findByText(strings.workflowsEmptyTitle)).toBeOnTheScreen();
  });

  test('shows an error and loads again on retry', async () => {
    let fail = true;
    const user = userEvent.setup();
    await renderScreen(() => (fail ? { status: 500 } : { status: 200, body: [TRIAGE] }));

    expect(await screen.findByText(strings.workflowsLoadFailed)).toBeOnTheScreen();
    fail = false;
    await user.press(screen.getByRole('button', { name: strings.retry }));

    expect(await screen.findByText('Bug triage')).toBeOnTheScreen();
  });

  test('says when the server cannot be reached', async () => {
    await renderScreen(() => null);

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();
  });

  test('disables a workflow on the server', async () => {
    const user = userEvent.setup();
    const { requests } = await renderScreen((method) =>
      method === 'GET'
        ? { status: 200, body: [TRIAGE] }
        : { status: 200, body: { ...TRIAGE, enabled: false } },
    );

    await user.press(await screen.findByRole('switch', { name: 'Bug triage' }));

    expect(screen.getByRole('switch', { name: 'Bug triage' })).not.toBeChecked();
    expect(requests[1].method).toBe('POST');
    expect(requests[1].url).toBe(`${BASE_URL}/workflows/w1/disable`);
    expect(screen.queryByText(strings.workflowToggleFailed)).toBeNull();
  });

  test('enables a workflow on the server', async () => {
    const user = userEvent.setup();
    const { requests } = await renderScreen((method) =>
      method === 'GET'
        ? { status: 200, body: [BRIEF] }
        : { status: 200, body: { ...BRIEF, enabled: true } },
    );

    await user.press(await screen.findByRole('switch', { name: 'Morning brief' }));

    expect(screen.getByRole('switch', { name: 'Morning brief' })).toBeChecked();
    expect(requests[1].url).toBe(`${BASE_URL}/workflows/w2/enable`);
  });

  test('puts the switch back and shows an error when the server refuses', async () => {
    const user = userEvent.setup();
    await renderScreen((method) =>
      method === 'GET' ? { status: 200, body: [TRIAGE] } : { status: 404 },
    );

    await user.press(await screen.findByRole('switch', { name: 'Bug triage' }));

    expect(await screen.findByText(strings.workflowToggleFailed)).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Bug triage' })).toBeChecked();
  });

  test('puts the switch back when the server cannot be reached', async () => {
    const user = userEvent.setup();
    await renderScreen((method) => (method === 'GET' ? { status: 200, body: [TRIAGE] } : null));

    await user.press(await screen.findByRole('switch', { name: 'Bug triage' }));

    expect(await screen.findByText(strings.serverUnreachable)).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Bug triage' })).toBeChecked();
  });

  test('signs out from the link', async () => {
    const user = userEvent.setup();
    const { onSignOut } = await renderScreen(() => ({ status: 200, body: [] }));

    await user.press(screen.getByRole('button', { name: strings.signOut }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  test('shows the trigger service logo from the server', async () => {
    await renderScreen(
      () => ({ status: 200, body: [TRIAGE] }),
      { status: 200, body: aboutBody([service('github', 'GitHub')]) },
    );

    expect(await screen.findByText('Bug triage')).toBeOnTheScreen();
    const logo = screen.getByTestId(LOGO_TEST_ID, { includeHiddenElements: true });
    expect(logo.props.source).toEqual({
      uri: `${BASE_URL}/static/services/github.png`,
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
  });

  test('shows the list with initials when the services cannot be loaded', async () => {
    await renderScreen(() => ({ status: 200, body: [TRIAGE] }), null);

    expect(await screen.findByText('Bug triage')).toBeOnTheScreen();
    expect(screen.getByText('GI', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  test('shows the status of each workflow', async () => {
    await renderScreen(() => ({ status: 200, body: [TRIAGE, BRIEF] }));

    expect(await screen.findByText(strings.workflowNeverRun)).toBeOnTheScreen();
    expect(screen.getByText(strings.workflowPaused)).toBeOnTheScreen();
  });
});
