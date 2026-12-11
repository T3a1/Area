import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './schema';

/** Typed client of the AREA API. */
export type ApiClient = Client<paths>;

/**
 * Creates the API client used by every screen.
 * @param baseUrl Server address configured by the user.
 * @param getToken Returns the session token, or `null` when signed out; read before each request.
 * @param fetchImpl `fetch` to use; tests pass a fake.
 * @returns A client that sends `Authorization: Bearer <token>` whenever a token is available.
 */
export function createApiClient(
  baseUrl: string,
  getToken: () => string | null,
  fetchImpl: typeof fetch = fetch,
): ApiClient {
  const client = createClient<paths>({ baseUrl, fetch: fetchImpl });
  client.use({
    onRequest({ request }) {
      const token = getToken();
      if (token !== null) {
        request.headers.set('Authorization', `Bearer ${token}`);
      }
      return request;
    },
  });
  return client;
}
