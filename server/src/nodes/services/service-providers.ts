import type { Provider } from '@nestjs/common';
import { DiscordApi } from './discord/discord-api.js';
import { GithubApi } from './github/github-api.js';
import { GmailApi } from './gmail/gmail-api.js';
import { GoogleCalendarApi } from './google-calendar/google-calendar-api.js';

export const SERVICE_PROVIDERS: Provider[] = [
  GithubApi,
  GmailApi,
  GoogleCalendarApi,
  DiscordApi,
];
