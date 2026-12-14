import type { ApiClient } from '../api/client';
import type { components } from '../api/schema';
import { strings } from '../i18n';
import type { Service } from '../workflows/describe';

/** Subscription as `GET /subscriptions` returns it. */
type Subscription = components['schemas']['SubscriptionDto'];

/** Service of the server, with whether the user has connected an account to it. */
export type ServiceEntry = Service & { connected: boolean };

/** Outcome of `loadServiceCatalog`. */
export type CatalogResult =
  | { type: 'success'; services: ServiceEntry[] }
  | { type: 'error'; message: string };

/**
 * Marks each service the user is subscribed to as connected.
 *
 * @param services Services from `GET /about.json`, in the server order.
 * @param subscriptions Subscriptions from `GET /subscriptions`.
 * @returns The services in the same order, each with `connected`.
 */
export function withConnections(
  services: readonly Service[],
  subscriptions: readonly Subscription[],
): ServiceEntry[] {
  const subscribed = new Set(subscriptions.map((s) => s.service));
  return services.map((service) => ({ ...service, connected: subscribed.has(service.name) }));
}

/**
 * Loads the services of the server and the user's subscriptions, at the same time.
 *
 * @param api Client of the configured server, with the session token.
 * @returns The services with their connection status, or the message to show.
 */
export async function loadServiceCatalog(api: ApiClient): Promise<CatalogResult> {
  try {
    const [about, subscriptions] = await Promise.all([
      api.GET('/about.json'),
      api.GET('/subscriptions'),
    ]);
    if (about.data === undefined || subscriptions.data === undefined)
      return { type: 'error', message: strings.servicesLoadFailed };
    return {
      type: 'success',
      services: withConnections(about.data.server.services, subscriptions.data),
    };
  } catch {
    return { type: 'error', message: strings.serverUnreachable };
  }
}
