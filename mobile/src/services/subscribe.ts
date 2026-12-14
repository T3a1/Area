import * as WebBrowser from 'expo-web-browser';
import type { ApiClient } from '../api/client';
import { strings } from '../i18n';

/**
 * Where the server sends the browser back after the provider. Allowed by the server in
 * `OAUTH_RETURN_URLS` (#209), and opens the app through the `scheme` of `app.json`.
 */
export const SERVICES_RETURN_URL = 'area://services';

/** Outcome of `subscribeService`. `cancel`: the user closed the browser. */
export type SubscribeResult =
  | { type: 'connected' }
  | { type: 'cancel' }
  | { type: 'error'; message: string };

/** Message for each error status of `POST /subscriptions/{service}`; others get a generic one. */
const SUBSCRIBE_ERRORS: Record<number, string> = {
  404: strings.serviceNotFound,
  503: strings.serviceNotConfigured,
};

/**
 * Connects the user's account of a service (OAuth2): asks the server for the provider address,
 * opens it in a Custom Tab, then reads the result from the return address
 * (`area://services?service=github&status=connected`). The server stores the tokens itself.
 *
 * @param api Client of the configured server, with the session token.
 * @param name Id of the service, e.g. `github`.
 * @returns `connected`, a cancel, or the message to show.
 */
export async function subscribeService(api: ApiClient, name: string): Promise<SubscribeResult> {
  let authorizeUrl: string;
  try {
    const { data, response } = await api.POST('/subscriptions/{service}', {
      params: { path: { service: name } },
      body: { returnTo: SERVICES_RETURN_URL },
    });
    if (data === undefined)
      return { type: 'error', message: SUBSCRIBE_ERRORS[response.status] ?? strings.subscribeFailed };
    authorizeUrl = data.authorizeUrl;
  } catch {
    return { type: 'error', message: strings.serverUnreachable };
  }
  let result: WebBrowser.WebBrowserAuthSessionResult;
  try {
    result = await WebBrowser.openAuthSessionAsync(authorizeUrl, SERVICES_RETURN_URL);
  } catch {
    return { type: 'error', message: strings.subscribeFailed };
  }
  if (result.type !== 'success')
    return { type: 'cancel' };
  const query = queryOf(result.url);
  if (query.service === name && query.status === 'connected')
    return { type: 'connected' };
  return { type: 'error', message: strings.subscribeFailed };
}

/** Outcome of `unsubscribeService`. */
export type UnsubscribeResult =
    { type: 'disconnected' }
  | { type: 'error'; message: string };

/**
 * Disconnects the user's account of a service: the server deletes the stored tokens.
 *
 * @param api Client of the configured server, with the session token.
 * @param name Id of the service, e.g. `github`.
 * @returns `disconnected`, or the message to show. A 404 (no subscription) counts as
 *   `disconnected`: the service is already not connected.
 */
export async function unsubscribeService(api: ApiClient, name: string): Promise<UnsubscribeResult> {
  try {
    const { response } = await api.DELETE('/subscriptions/{service}', {
      params: { path: { service: name } },
    });
    if (response.status === 204 || response.status === 404)
      return { type: 'disconnected' };
    return { type: 'error', message: strings.unsubscribeFailed };
  } catch {
    return { type: 'error', message: strings.serverUnreachable };
  }
}

/**
 * Reads the query of an address. Written here because the `URL` of React Native cannot read
 * the query of an `area://` address.
 *
 * @param url Address, e.g. `area://services?service=github&status=connected`.
 * @returns Each query parameter by name, decoded: `{ service: 'github', status: 'connected' }`.
 */
export function queryOf(url: string): Record<string, string> {
  const query = url.split('#')[0].split('?')[1] ?? '';
  const pairs = query.split('&').filter((pair) => pair !== '');
  return Object.fromEntries(
    pairs.map((pair) => {
      const [key, value = ''] = pair.split('=');
      return [decodeURIComponent(key), decodeURIComponent(value.replace(/\+/g, ' '))];
    }),
  );
}

/**
 * Tells whether a link opened in the app is the browser coming back from a provider. The
 * subscription reads it itself, so the router must not open it as a screen.
 *
 * @param path Link received by the app, e.g. `area://services?service=github&status=connected`.
 * @returns `true` for `area://services` and `/services` with a query.
 */
export function isServicesReturnLink(path: string): boolean {
  return /^(area:\/\/\/?|\/)services\?/.test(path);
}
