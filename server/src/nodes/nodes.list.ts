import type { Type } from '@nestjs/common';
import type { AreaNode } from './node.types.js';
import { DiscordPostMessageReaction } from './services/discord/post-message.reaction.js';
import { GithubCommentReaction } from './services/github/comment.reaction.js';
import { GithubNewIssueAction } from './services/github/new-issue.action.js';
import { GmailSendReaction } from './services/gmail/send.reaction.js';
import { GoogleCalendarCreateEventReaction } from './services/google-calendar/create-event.reaction.js';
import { GoogleCalendarEventStartingAction } from './services/google-calendar/event-starting.action.js';
import { TimerEveryAction } from './services/timer/every.action.js';

/**
 * Every Action and REAction of the server. This is the only place a node is
 * registered: add the class here (see README.md). No code is loaded at runtime.
 */
export const NODE_CLASSES: Type<AreaNode>[] = [
  GithubNewIssueAction,
  GithubCommentReaction,
  GmailSendReaction,
  GoogleCalendarEventStartingAction,
  GoogleCalendarCreateEventReaction,
  DiscordPostMessageReaction,
  TimerEveryAction,
];
