import { createApiClient } from './client';

const BASE_URL = 'http://10.0.0.1:8080';

/**
 * Fake `fetch` that records each request and answers `{}` with the given status.
 * @param status HTTP status of every answer.
 * @returns The recorded requests and the fake to pass to the client.
 */
function fakeFetch(status = 200) {
  const requests: Request[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    // openapi-fetch always passes a `Request` object.
    requests.push(input as Request);
    return new Response('{}', { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { requests, fetchImpl };
}

describe('createApiClient', () => {
  test('calls the configured server address', async () => {
    const { requests, fetchImpl } = fakeFetch();
    const api = createApiClient(BASE_URL, () => null, { fetchImpl });

    await api.GET('/about.json');

    expect(requests[0].url).toBe(`${BASE_URL}/about.json`);
  });

  test('sends the session token as a bearer token', async () => {
    const { requests, fetchImpl } = fakeFetch();
    const api = createApiClient(BASE_URL, () => 'abc', { fetchImpl });

    await api.GET('/workflows');

    expect(requests[0].headers.get('Authorization')).toBe('Bearer abc');
  });

  test('sends no Authorization header when signed out', async () => {
    const { requests, fetchImpl } = fakeFetch();
    const api = createApiClient(BASE_URL, () => null, { fetchImpl });

    await api.GET('/workflows');

    expect(requests[0].headers.has('Authorization')).toBe(false);
  });

  test('reads the token again before each request', async () => {
    const { requests, fetchImpl } = fakeFetch();
    let token: string | null = null;
    const api = createApiClient(BASE_URL, () => token, { fetchImpl });

    await api.GET('/workflows');
    token = 'abc';
    await api.GET('/workflows');

    expect(requests[0].headers.has('Authorization')).toBe(false);
    expect(requests[1].headers.get('Authorization')).toBe('Bearer abc');
  });

  test('reports a 401 to a request that carried a token', async () => {
    const { fetchImpl } = fakeFetch(401);
    const onUnauthorized = jest.fn();
    const api = createApiClient(BASE_URL, () => 'abc', { fetchImpl, onUnauthorized });

    await api.GET('/workflows');

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test('does not report a 401 to a request without token', async () => {
    const { fetchImpl } = fakeFetch(401);
    const onUnauthorized = jest.fn();
    const api = createApiClient(BASE_URL, () => null, { fetchImpl, onUnauthorized });

    await api.POST('/auth/login', { body: { email: 'ada@example.com', password: 'x' } });

    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});
