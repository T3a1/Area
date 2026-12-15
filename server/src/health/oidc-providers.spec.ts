import { GOOGLE_DISCOVERY_URL, OidcProviders } from './oidc-providers.js';

describe('OidcProviders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('lists Google when its client id and secret are set', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');

    expect(new OidcProviders().discoveryUrls()).toEqual([GOOGLE_DISCOVERY_URL]);
  });

  it('lists nothing when Google is only half configured', () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'id');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', '');

    expect(new OidcProviders().discoveryUrls()).toEqual([]);
  });
});
