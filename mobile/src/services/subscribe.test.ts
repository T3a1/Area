import * as WebBrowser from 'expo-web-browser';
import { createApiClient } from '../api/client';
import { strings } from '../i18n';
import {
  isServicesReturnLink,
  queryOf,
  SERVICES_RETURN_URL,
  subscribeService,
  unsubscribeService,
} from './subscribe';

jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));

const BASE_URL = 'https://area.example.com';
const AUTHORIZE_URL = 'https://github.com/login/oauth/authorize?client_id=x&state=y';

/**
 * Fake server for `POST /subscriptions/{service}`.
 *
 * @param status HTTP status to answer, or `null` to simulate a network error.
 * @returns The recorded requests and a client that uses the fake server.
 */
function fakeServer(status: number | null) {
  const requests: { url: string; body: unknown }[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const request = input as Request;
    requests.push({ url: request.url, body: await request.json() });
    if (status === null)
      throw new TypeError('Network request failed');
    const body = status === 200 ? { authorizeUrl: AUTHORIZE_URL } : { message: 'error' };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  return { requests, api: createApiClient(BASE_URL, () => 'abc', { fetchImpl }) };
}

/**
 * Makes the browser return `result`.
 *
 * @param result What the Custom Tab returns, or an `Error` to throw.
 */
function browserReturns(result: WebBrowser.WebBrowserAuthSessionResult | Error) {
  jest.mocked(WebBrowser.openAuthSessionAsync).mockImplementation(async () => {
    if (result instanceof Error)
      throw result;
    return result;
  });
}

describe('subscribeService', () => {
  beforeEach(() => jest.mocked(WebBrowser.openAuthSessionAsync).mockReset());

  test('asks the server, opens the provider, then reads the return address', async () => {
    const { requests, api } = fakeServer(200);
    browserReturns({ type: 'success', url: `${SERVICES_RETURN_URL}?service=github&status=connected` });

    const result = await subscribeService(api, 'github');

    expect(result).toEqual({ type: 'connected' });
    expect(requests).toEqual([
      { url: `${BASE_URL}/subscriptions/github`, body: { returnTo: SERVICES_RETURN_URL } },
    ]);
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(AUTHORIZE_URL, SERVICES_RETURN_URL);
  });

  test.each(['cancel', 'dismiss'])('is a cancel when the browser answers %s', async (type) => {
    // The enum of `expo-web-browser` is mocked away: its values are these strings.
    browserReturns({ type: type as WebBrowser.WebBrowserResultType });

    expect(await subscribeService(fakeServer(200).api, 'github')).toEqual({ type: 'cancel' });
  });

  test.each([
    ['the provider failed', 'service=github&status=error'],
    ['it is about another service', 'service=gmail&status=connected'],
  ])('fails when %s', async (_, query) => {
    browserReturns({ type: 'success', url: `${SERVICES_RETURN_URL}?${query}` });

    expect(await subscribeService(fakeServer(200).api, 'github')).toEqual({
      type: 'error',
      message: strings.subscribeFailed,
    });
  });

  test.each([
    [404, strings.serviceNotFound],
    [503, strings.serviceNotConfigured],
    [400, strings.subscribeFailed],
  ])('says why when the server answers %i, without opening the browser', async (status, message) => {
    expect(await subscribeService(fakeServer(status).api, 'github')).toEqual({ type: 'error', message });
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  test('says the server cannot be reached', async () => {
    expect(await subscribeService(fakeServer(null).api, 'github')).toEqual({
      type: 'error',
      message: strings.serverUnreachable,
    });
  });

  test('fails when the browser cannot be opened', async () => {
    browserReturns(new Error('No browser'));

    expect(await subscribeService(fakeServer(200).api, 'github')).toEqual({
      type: 'error',
      message: strings.subscribeFailed,
    });
  });
});

describe('queryOf', () => {
  test.each([
    ['area://services?service=github&status=connected', { service: 'github', status: 'connected' }],
    ['area://services?a=1%2F2&b=x+y#top', { a: '1/2', b: 'x y' }],
    ['area://services?flag', { flag: '' }],
    ['area://services', {}],
  ])('reads %s', (url, expected) => {
    expect(queryOf(url)).toEqual(expected);
  });
});

describe('isServicesReturnLink', () => {
  test.each([
    ['area://services?service=github&status=connected', true],
    ['area:///services?service=github&status=connected', true],
    ['/services?service=github&status=connected', true],
    ['/services', false],
    ['area://services', false],
    ['/service/github', false],
    ['area://auth/google?code=x', false],
  ])('%s gives %s', (path, expected) => {
    expect(isServicesReturnLink(path)).toBe(expected);
  });
});

describe('unsubscribeService', () => {
  /**
   * Fake server for `DELETE /subscriptions/{service}`.
   *
   * @param status HTTP status to answer, or `null` to simulate a network error.
   * @returns The recorded requests and a client that uses the fake server.
   */
  function deleteServer(status: number | null) {
    const requests: { method: string; url: string }[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      const request = input as Request;
      requests.push({ method: request.method, url: request.url });
      if (status === null)
        throw new TypeError('Network request failed');
      return new Response(null, { status });
    };
    return { requests, api: createApiClient(BASE_URL, () => 'abc', { fetchImpl }) };
  }

  test('deletes the subscription of the service', async () => {
    const { api, requests } = deleteServer(204);

    expect(await unsubscribeService(api, 'github')).toEqual({ type: 'disconnected' });
    expect(requests).toEqual([{ method: 'DELETE', url: `${BASE_URL}/subscriptions/github` }]);
  });

  test('counts a missing subscription as disconnected', async () => {
    expect(await unsubscribeService(deleteServer(404).api, 'github')).toEqual({ type: 'disconnected' });
  });

  test('says it failed when the server answers 500', async () => {
    expect(await unsubscribeService(deleteServer(500).api, 'github')).toEqual({
      type: 'error',
      message: strings.unsubscribeFailed,
    });
  });

  test('says the server cannot be reached', async () => {
    expect(await unsubscribeService(deleteServer(null).api, 'github')).toEqual({
      type: 'error',
      message: strings.serverUnreachable,
    });
  });
});
