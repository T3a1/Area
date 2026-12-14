export interface OauthProvider {
  readonly service: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly scopes: readonly string[];
  /** Extra parameters the provider needs on the authorization address. */
  readonly authorizeParams?: Readonly<Record<string, string>>;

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
  {
    service: 'gmail',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/gmail.send'],
    // Without both, Google gives no refresh token and access ends after 1 hour.
    authorizeParams: { access_type: 'offline', prompt: 'consent' },
    // The Google client of the sign-in, with one more redirect URI.
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
  },
];

export function findOauthProvider(service: string): OauthProvider | undefined {
  return OAUTH_PROVIDERS.find((provider) => provider.service === service);
}
