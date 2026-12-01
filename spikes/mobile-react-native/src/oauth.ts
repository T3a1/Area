// GitHub OAuth app used to test step 4. The client ID is public; the client secret never goes in the app:
// exchanging the code for a token is the server's job.
export const GITHUB_CLIENT_ID = 'Ov23limgAg77sEUh7bev';

// Must match the callback URL registered on the GitHub OAuth app, character for character.
export const REDIRECT_SCHEME = 'area-spike';
export const REDIRECT_PATH = 'oauth/callback';

export const GITHUB_DISCOVERY = {
  authorizationEndpoint: 'https://github.com/login/oauth/authorize',
  tokenEndpoint: 'https://github.com/login/oauth/access_token',
};

export const GITHUB_SCOPES = ['read:user'];
