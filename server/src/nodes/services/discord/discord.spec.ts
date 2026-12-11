import { checkSchema, validateValue } from '../../node-schema.js';
import {
  DISCORD_BOT_TOKEN_ENV,
  DiscordApi,
  DiscordApiError,
  assertChannelId,
} from './discord-api.js';
import { DiscordPostMessageReaction } from './post-message.reaction.js';

const TOKEN = 'bot-secret-token';
const context = { userId: 'u1' };

function stubFetch(status: number, body: unknown = {}) {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv(DISCORD_BOT_TOKEN_ENV, TOKEN);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('discord.post_message', () => {
  const node = new DiscordPostMessageReaction(new DiscordApi());

  it('declares valid schemas', () => {
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(
      validateValue(
        node.params,
        { channel_id: '123456789', content: 'hi' },
        'params',
      ),
    ).toEqual([]);
    expect(validateValue(node.params, {}, 'params')).not.toEqual([]);
  });

  it('posts the message as the bot, without mentions, and returns its ids', async () => {
    const fetchMock = stubFetch(200, {
      id: '555',
      channel_id: '123456789',
      author: { id: 'x' },
    });

    const output = await node.execute(
      { channel_id: '123456789', content: 'Hello @everyone' },
      context,
    );

    expect(output).toEqual({ id: '555', channel_id: '123456789' });
    expect(validateValue(node.output, output, 'output')).toEqual([]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://discord.com/api/v10/channels/123456789/messages');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bot ${TOKEN}`,
    );
    expect(JSON.parse(init.body as string)).toEqual({
      content: 'Hello @everyone',
      allowed_mentions: { parse: [] },
    });
  });

  it.each([
    [{ channel_id: '../users', content: 'x' }, 'channel_id'],
    [{ channel_id: '12', content: 'x' }, 'channel_id'],
    [{ channel_id: '123456789', content: '   ' }, 'content'],
    [{ channel_id: '123456789', content: 'x'.repeat(2001) }, 'content'],
  ])('rejects %j before any call', async (params, message) => {
    const fetchMock = stubFetch(200);

    await expect(node.execute(params, context)).rejects.toThrow(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails clearly when the server has no bot token', async () => {
    vi.stubEnv(DISCORD_BOT_TOKEN_ENV, '');
    const fetchMock = stubFetch(200);

    await expect(
      node.execute({ channel_id: '123456789', content: 'x' }, context),
    ).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails the step with the status, never leaking the token', async () => {
    stubFetch(403, { message: `Missing Access ${TOKEN}` });

    const error = await node
      .execute({ channel_id: '123456789', content: 'x' }, context)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DiscordApiError);
    expect((error as DiscordApiError).status).toBe(403);
    expect((error as DiscordApiError).message).not.toContain(TOKEN);
  });

  it('fails when Discord does not answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('network down');
      }),
    );

    await expect(
      node.execute({ channel_id: '123456789', content: 'x' }, context),
    ).rejects.toMatchObject({ status: 502 });
  });
});

describe('assertChannelId', () => {
  it('accepts a snowflake', () => {
    expect(assertChannelId('1234567890123456789')).toBe('1234567890123456789');
  });
});
