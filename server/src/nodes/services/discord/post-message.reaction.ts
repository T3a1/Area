import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { ReactionNode } from '../../node.types.js';
import { DiscordApi, DiscordApiError, assertChannelId } from './discord-api.js';
import { DISCORD } from './discord.info.js';

const MAX_LENGTH = 2000;

interface PostMessageParams {
  channel_id: string;
  content: string;
}

interface PostMessageOutput {
  id: string;
  channel_id: string;
}

interface DiscordMessage {
  id: string;
  channel_id: string;
}

@Injectable()
export class DiscordPostMessageReaction implements ReactionNode<
  PostMessageParams,
  PostMessageOutput
> {
  readonly kind = 'reaction';
  readonly service: string = DISCORD.name;
  readonly serviceInfo = DISCORD;
  readonly name: string = 'post_message';
  readonly displayName = 'Post a message';
  readonly description = 'Posts a message in a Discord channel.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['channel_id', 'content'],
    properties: {
      channel_id: { type: 'string', description: 'Id of the channel' },
      content: {
        type: 'string',
        description: `Text of the message (up to ${MAX_LENGTH} characters)`,
      },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Id of the message' },
      channel_id: { type: 'string', description: 'Id of the channel' },
    },
  };

  constructor(private readonly discord: DiscordApi) {}

  async execute(params: PostMessageParams): Promise<PostMessageOutput> {
    const channelId = assertChannelId(params.channel_id);
    if (
      typeof params.content !== 'string' ||
      params.content.trim() === '' ||
      params.content.length > MAX_LENGTH
    ) {
      throw new DiscordApiError(
        400,
        `content must have 1 to ${MAX_LENGTH} characters`,
      );
    }

    const message = await this.discord.post<DiscordMessage>(
      `/channels/${channelId}/messages`,
      { content: params.content, allowed_mentions: { parse: [] } },
    );
    return { id: message.id, channel_id: message.channel_id };
  }
}
