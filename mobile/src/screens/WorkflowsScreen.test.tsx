import { render, screen, userEvent } from '@testing-library/react-native';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import { workflow } from '../workflows/fixtures';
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
 * @param answer Answers of the fake server.
 * @returns The recorded requests and the sign-out mock.
 */
async function renderScreen(answer: (method: string, path: string) => Answer) {
  const { requests, api } = fakeServer(answer);
  const onSignOut = jest.fn();
  await render(<WorkflowsScreen api={api} signingOut={false} onSignOut={onSignOut} />);
  return { requests, onSignOut };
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
});
