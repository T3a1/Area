import { NotSubscribedError } from '../../../oauth/subscriptions.service.js';
import type { SubscriptionsService } from '../../../oauth/subscriptions.service.js';
import { ReconnectRequiredError } from '../../node.types.js';
import { GithubApi, GithubApiError, assertRepo } from './github-api.js';

const TOKEN = 'gho_secret_token';

function api(accessToken: () => Promise<string> = async () => TOKEN) {
  const tokenOf = vi.fn(accessToken);
  const subscriptions = {
    accessToken: tokenOf,
  } as unknown as SubscriptionsService;
  return { api: new GithubApi(subscriptions), tokenOf };
}

function respond(status: number, body: unknown = {}) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GithubApi', () => {
  it('calls GitHub with the stored token of the user', async () => {
    const fetchMock = respond(200, [{ id: 1 }]);
    const { api: github, tokenOf } = api();

    const result = await github.get('u1', '/repos/o/r/issues', {
      state: 'all',
    });

    expect(result).toEqual([{ id: 1 }]);
    expect(tokenOf).toHaveBeenCalledWith('u1', 'github');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(url.toString()).toBe(
      'https://api.github.com/repos/o/r/issues?state=all',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${TOKEN}`,
    );
  });

  it('posts a JSON body', async () => {
    const fetchMock = respond(201, { id: 5 });

    await api().api.post('u1', '/repos/o/r/issues/1/comments', { body: 'hi' });

    const [, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"body":"hi"}');
  });

  it('fails when the user is not subscribed, without calling GitHub', async () => {
    const fetchMock = respond(200);
    const { api: github } = api(() =>
      Promise.reject(new NotSubscribedError('github')),
    );

    const error = await github.get('u1', '/user').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect(error).toMatchObject({ service: 'github', status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks to reconnect when GitHub refuses the token (expired or revoked)', async () => {
    respond(401, { message: `bad credentials ${TOKEN}` });

    const error = await api()
      .api.get('u1', '/user')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect(error).toMatchObject({ service: 'github', status: 401 });
    expect((error as Error).message).not.toContain(TOKEN);
  });

  it('fails with the status when GitHub refuses, and never leaks the token', async () => {
    respond(403, { message: `bad credentials ${TOKEN}` });

    const error = await api()
      .api.get('u1', '/user')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GithubApiError);
    expect((error as GithubApiError).status).toBe(403);
    expect((error as GithubApiError).message).not.toContain(TOKEN);
  });

  it('fails when GitHub does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );

    await expect(api().api.get('u1', '/user')).rejects.toMatchObject({
      status: 502,
    });
  });
});

describe('assertRepo', () => {
  it('accepts owner/name', () => {
    expect(assertRepo('T3a1/Area')).toBe('T3a1/Area');
  });

  it.each([
    '',
    'owner',
    'a/b/c',
    '../etc/passwd',
    '../user',
    'owner/..',
    './x',
    'a/b?x=1',
    42,
    undefined,
  ])('rejects %j', (value) => {
    expect(() => assertRepo(value)).toThrow('owner/name');
  });
});
