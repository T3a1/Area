import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import type { Service } from '../workflows/describe';
import { loadServiceCatalog, withConnections } from './catalog';

/**
 * Builds a service as `GET /about.json` describes it.
 *
 * @param name Service id; also used for the display name and the logo path.
 * @returns The service, with no action and no reaction.
 */
function service(name: string): Service {
  return {
    name,
    display_name: name.toUpperCase(),
    icon_url: `/static/services/${name}.png`,
    needs_subscription: true,
    actions: [],
    reactions: [],
  };
}

/**
 * Builds a subscription as `GET /subscriptions` returns it.
 *
 * @param name Service id.
 * @returns The subscription.
 */
function subscription(name: string) {
  return { service: name, createdAt: '2026-12-01T00:00:00.000Z' };
}

/** Answer of the fake server to one path: status and JSON body. */
type Answer = { status: number; body?: unknown };

/**
 * Client whose `fetch` answers each path with the given status and body.
 *
 * @param answers Answer by path, e.g. `/about.json`.
 * @returns A client of a fake server.
 */
function apiAnswering(answers: Record<string, Answer>) {
  const fetchImpl: typeof fetch = async (input) => {
    const { pathname } = new URL((input as Request).url);
    const { status, body = {} } = answers[pathname];
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return createApiClient('http://10.0.0.1:8080', () => 'abc', { fetchImpl });
}

/**
 * Body of `GET /about.json` with the given services.
 *
 * @param services Services of the server.
 * @returns The body.
 */
function about(services: Service[]) {
  return { client: { host: '10.0.0.2' }, server: { current_time: 0, services } };
}

describe('withConnections', () => {
  test('marks the subscribed services as connected, in the server order', () => {
    const services = [service('github'), service('timer'), service('gmail')];

    const entries = withConnections(services, [subscription('gmail'), subscription('github')]);

    expect(entries.map((e) => [e.name, e.connected])).toEqual([
      ['github', true],
      ['timer', false],
      ['gmail', true],
    ]);
  });

  test('ignores a subscription to a service the server no longer lists', () => {
    const entries = withConnections([service('github')], [subscription('spotify')]);

    expect(entries).toEqual([{ ...service('github'), connected: false }]);
  });
});

describe('loadServiceCatalog', () => {
  test('returns the services with their connection status', async () => {
    const api = apiAnswering({
      '/about.json': { status: 200, body: about([service('github'), service('timer')]) },
      '/subscriptions': { status: 200, body: [subscription('github')] },
    });

    const result = await loadServiceCatalog(api);

    expect(result).toEqual({
      type: 'success',
      services: [
        { ...service('github'), connected: true },
        { ...service('timer'), connected: false },
      ],
    });
  });

  test.each([
    ['/about.json', 500],
    ['/subscriptions', 401],
  ])('fails when %s answers %i', async (path, status) => {
    const answers: Record<string, Answer> = {
      '/about.json': { status: 200, body: about([service('github')]) },
      '/subscriptions': { status: 200, body: [] },
    };
    answers[path] = { status };

    const result = await loadServiceCatalog(apiAnswering(answers));

    expect(result).toEqual({ type: 'error', message: strings.servicesLoadFailed });
  });

  test('says the server cannot be reached when the request fails', async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new TypeError('Network request failed');
    };
    const api = createApiClient('http://10.0.0.1:8080', () => 'abc', { fetchImpl });

    const result = await loadServiceCatalog(api);

    expect(result).toEqual({ type: 'error', message: strings.serverUnreachable });
  });
});
