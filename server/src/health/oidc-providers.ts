import { Injectable } from '@nestjs/common';

export const GOOGLE_DISCOVERY_URL =
  'https://accounts.google.com/.well-known/openid-configuration';

/**
 * Lists the discovery documents of the configured OIDC providers. Applies the
 * same rule as `GoogleConfig.client()` until the auth module exports it
 * (request opened from #263); nothing else is read and nothing is logged.
 */
@Injectable()
export class OidcProviders {
  discoveryUrls(): string[] {
    const configured =
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET;
    return configured ? [GOOGLE_DISCOVERY_URL] : [];
  }
}
