import type { Provider } from '@nestjs/common';
import { DiscordApi } from './discord/discord-api.js';
import { GithubApi } from './github/github-api.js';
import { GmailApi } from './gmail/gmail-api.js';

export const SERVICE_PROVIDERS: Provider[] = [GithubApi, GmailApi, DiscordApi];
