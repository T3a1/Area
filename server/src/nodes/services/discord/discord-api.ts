import { Injectable } from '@nestjs/common';

const API_URL = 'https://discord.com/api/v10';
const CHANNEL_ID = /^[0-9]{5,25}$/;

export const DISCORD_BOT_TOKEN_ENV = 'DISCORD_BOT_TOKEN';

export class DiscordApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'DiscordApiError';
  }
}

export function assertChannelId(channelId: unknown): string {
  if (typeof channelId !== 'string' || !CHANNEL_ID.test(channelId)) {
    throw new DiscordApiError(400, 'channel_id must be a Discord channel id');
  }
  return channelId;
}

@Injectable()
export class DiscordApi {
  async post<T>(path: string, body: unknown): Promise<T> {
    const token = process.env[DISCORD_BOT_TOKEN_ENV];
    if (!token) {
      throw new DiscordApiError(
        503,
        `${DISCORD_BOT_TOKEN_ENV} is not set on this server`,
      );
    }
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bot ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'area-server',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new DiscordApiError(502, 'Discord did not answer');
    }
    if (!response.ok) {
      throw new DiscordApiError(
        response.status,
        `Discord answered ${response.status} on POST ${path}`,
      );
    }
    return (await response.json()) as T;
  }
}
