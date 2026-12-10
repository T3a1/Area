export interface OauthProvider {
  readonly service: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly scopes: readonly string[];

  readonly clientIdEnv: string;
  readonly clientSecretEnv: string;
}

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
