import createClient, { type Client } from 'openapi-fetch';
import type { paths } from './schema';

/** Typed client of the AREA API. */
export type ApiClient = Client<paths>;

/** Optional settings of `createApiClient`. */
export type ClientOptions = {
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
};

/**
 * Creates the API client used by every screen.
 * @param baseUrl Server address configured by the user.
 * @param getToken Returns the session token, or `null` when signed out; read before each request.
 * @param options.fetchImpl `fetch` to use; tests pass a fake.
 * @param options.onUnauthorized Called when the server answers 401 to a request that carried a
 *   token, i.e. the session is no longer valid. Not called for a 401 without token (wrong password).
 * @returns A client that sends `Authorization: Bearer <token>` whenever a token is available.
 */
export function createApiClient(
  baseUrl: string,
  getToken: () => string | null,
  { fetchImpl = fetch, onUnauthorized }: ClientOptions = {},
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
    onResponse({ request, response }) {
      if (response.status === 401 && request.headers.has('Authorization'))
        onUnauthorized?.();
      // Return nothing: openapi-fetch checks `instanceof Response` on a returned value, and the
      // native fetch of React Native answers with objects that fail this check on Android.
    },
  });
  return client;
}
