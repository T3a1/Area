import { NotSubscribedError } from '../../../oauth/subscriptions.service.js';
import type { SubscriptionsService } from '../../../oauth/subscriptions.service.js';
import { checkSchema, validateValue } from '../../node-schema.js';
import { ReconnectRequiredError } from '../../node.types.js';
import { GmailApi, GmailApiError } from './gmail-api.js';
import { GmailSendReaction } from './send.reaction.js';

const TOKEN = 'ya29.secret-token';
const context = { userId: 'u1' };

function setup(accessToken: () => Promise<string> = async () => TOKEN) {
  const tokenOf = vi.fn(accessToken);
  const gmail = new GmailApi({
    accessToken: tokenOf,
  } as unknown as SubscriptionsService);
  return { node: new GmailSendReaction(gmail), tokenOf };
}

function stubFetch(status: number, body: unknown = {}) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentMessage(fetchMock: ReturnType<typeof stubFetch>): string {
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  const { raw } = JSON.parse(init.body as string) as { raw: string };
  return Buffer.from(raw, 'base64url').toString('utf8');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('gmail.send', () => {
  it('declares valid schemas', () => {
    const { node } = setup();
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(
      validateValue(
        node.params,
        { to: 'a@b.fr', subject: 's', body: 'b' },
        'params',
      ),
    ).toEqual([]);
    expect(validateValue(node.params, { to: 'a@b.fr' }, 'params')).not.toEqual(
      [],
    );
  });

  it('sends the email with the stored token of the user', async () => {
    const fetchMock = stubFetch(200, { id: 'm1', threadId: 't1' });
    const { node, tokenOf } = setup();

    const output = await node.execute(
      { to: 'dest@example.com', subject: 'Hello', body: 'Body text' },
      context,
    );

    expect(output).toEqual({ id: 'm1', thread_id: 't1' });
    expect(validateValue(node.output, output, 'output')).toEqual([]);
    expect(tokenOf).toHaveBeenCalledWith('u1', 'gmail');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${TOKEN}`,
    );
    const message = sentMessage(fetchMock);
    expect(message).toContain('To: dest@example.com');
    expect(message).toContain('MIME-Version: 1.0');
    const encodedBody = message.split('\r\n\r\n')[1].replace(/\r\n/g, '');
    expect(Buffer.from(encodedBody, 'base64').toString('utf8')).toBe(
      'Body text',
    );
  });

  it('encodes a non-ASCII subject and body', async () => {
    const fetchMock = stubFetch(200, { id: 'm1', threadId: 't1' });

    await setup().node.execute(
      { to: 'a@b.fr', subject: 'Été ✓', body: 'Voilà' },
      context,
    );

    const subject = /Subject: =\?UTF-8\?B\?(.+)\?=/.exec(
      sentMessage(fetchMock),
    );
    expect(Buffer.from(subject![1], 'base64').toString('utf8')).toBe('Été ✓');
  });

  it.each([
    [{ to: 'nope', subject: 's', body: 'b' }, 'to'],
    [{ to: 'a@b.fr, c@d.fr', subject: 's', body: 'b' }, 'to'],
    [{ to: 'a@b.fr\nBcc: x@y.fr', subject: 's', body: 'b' }, 'to'],
    [{ to: 'a@b.fr', subject: 's\r\nBcc: x@y.fr', body: 'b' }, 'subject'],
    [{ to: 'a@b.fr', subject: '  ', body: 'b' }, 'subject'],
  ])('rejects %j before any call', async (params, message) => {
    const fetchMock = stubFetch(200);

    await expect(setup().node.execute(params, context)).rejects.toThrow(
      message,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when the user is not subscribed, without calling Gmail', async () => {
    const fetchMock = stubFetch(200);
    const { node } = setup(() =>
      Promise.reject(new NotSubscribedError('gmail')),
    );

    const error = await node
      .execute({ to: 'a@b.fr', subject: 's', body: 'b' }, context)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect(error).toMatchObject({ service: 'gmail', status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks to reconnect when Gmail refuses the token (expired or revoked)', async () => {
    stubFetch(401, { error: { message: `invalid ${TOKEN}` } });

    const error = await setup()
      .node.execute({ to: 'a@b.fr', subject: 's', body: 'b' }, context)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReconnectRequiredError);
    expect(error).toMatchObject({ service: 'gmail', status: 401 });
    expect((error as Error).message).not.toContain(TOKEN);
  });

  it('fails the step with the status, never leaking the token', async () => {
    stubFetch(403, { error: { message: `denied ${TOKEN}` } });

    const error = await setup()
      .node.execute({ to: 'a@b.fr', subject: 's', body: 'b' }, context)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GmailApiError);
    expect((error as GmailApiError).status).toBe(403);
    expect((error as GmailApiError).message).not.toContain(TOKEN);
  });

  it('fails when Gmail does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );

    await expect(
      setup().node.execute({ to: 'a@b.fr', subject: 's', body: 'b' }, context),
    ).rejects.toMatchObject({ status: 502 });
  });
});
