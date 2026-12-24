import { NotSubscribedError } from '../../../oauth/subscriptions.service.js';
import type { SubscriptionsService } from '../../../oauth/subscriptions.service.js';
import { ReconnectRequiredError } from '../../node.types.js';
import {
  EVENTS_PATH,
  GoogleCalendarApi,
  GoogleCalendarApiError,
} from './google-calendar-api.js';

const TOKEN = 'ya29.secret-token';

function setup(accessToken: () => Promise<string> = async () => TOKEN) {
  const tokenOf = vi.fn(accessToken);
  const api = new GoogleCalendarApi({
    accessToken: tokenOf,
  } as unknown as SubscriptionsService);
  return { api, tokenOf };
}

function stubFetch(status: number, body: unknown = {}) {
  const fetchMock = vi.fn(async (_url: URL, _init: RequestInit) =>
    Response.json(body, { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GoogleCalendarApi', () => {
  it('reads with the stored token of the user', async () => {
    const fetchMock = stubFetch(200, { items: [] });
    const { api, tokenOf } = setup();

    await expect(
      api.get('u1', EVENTS_PATH, { timeMin: '2027-01-18T10:00:00.000Z' }),
    ).resolves.toEqual({ items: [] });

    expect(tokenOf).toHaveBeenCalledWith('u1', 'google_calendar');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.href).toBe(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=2027-01-18T10%3A00%3A00.000Z',
    );
    expect(init.method).toBe('GET');
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${TOKEN}` });
  });

  it('posts a JSON body', async () => {
    const fetchMock = stubFetch(200, { id: 'e1' });

    await setup().api.post('u1', EVENTS_PATH, { summary: 'Hello' });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"summary":"Hello"}');
  });

  it('asks to reconnect when the user is not subscribed, without any call', async () => {
    const fetchMock = stubFetch(200);
    const { api } = setup(() =>
      Promise.reject(new NotSubscribedError('google_calendar')),
    );

    const error = await api.get('u1', EVENTS_PATH).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect(error).toMatchObject({ service: 'google_calendar', status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks to reconnect when Google refuses the token', async () => {
    stubFetch(401, { error: { message: `invalid ${TOKEN}` } });

    const error = await setup()
      .api.get('u1', EVENTS_PATH)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect((error as Error).message).not.toContain(TOKEN);
  });

  it.each([403, 500])(
    'fails with the status %i, never leaking the token',
    async (status) => {
      stubFetch(status, { error: { message: `denied ${TOKEN}` } });

      const error = await setup()
        .api.get('u1', EVENTS_PATH)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(GoogleCalendarApiError);
      expect((error as GoogleCalendarApiError).status).toBe(status);
      expect((error as Error).message).not.toContain(TOKEN);
    },
  );

  it('fails when Google does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );

    await expect(setup().api.get('u1', EVENTS_PATH)).rejects.toMatchObject({
      status: 502,
    });
  });
});
