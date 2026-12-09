/** What the OAuth2 flow needs to know about a third-party service. */
export interface OauthProvider {
  /** Service id, as in the node registry and `about.json`. */
  readonly service: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly scopes: readonly string[];
  /** Names of the environment variables holding the client credentials. */
  readonly clientIdEnv: string;
  readonly clientSecretEnv: string;
}

/** Every service a user can subscribe to. Add a provider here to support one more. */
export const OAUTH_PROVIDERS: readonly OauthProvider[] = [
  {
    service: 'github',
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scopes: ['public_repo'],
    clientIdEnv: 'GITHUB_CLIENT_ID',
    clientSecretEnv: 'GITHUB_CLIENT_SECRET',
  },
];

export function findOauthProvider(service: string): OauthProvider | undefined {
  return OAUTH_PROVIDERS.find((provider) => provider.service === service);
}
