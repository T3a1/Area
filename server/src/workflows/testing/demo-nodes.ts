import { Injectable, type Type } from '@nestjs/common';
import type { ObjectSchema } from '../../nodes/node-schema.js';
import type {
  ActionNode,
  AreaNode,
  PollResult,
  ReactionNode,
} from '../../nodes/node.types.js';

/**
 * Test-only nodes with the ids of the bug triage demo (ADR-0008), so the
 * workflow tests can save `demoDefinition()`. They do nothing when run.
 */

@Injectable()
export class FakeIssueOpened implements ActionNode {
  readonly kind = 'action';
  readonly service = 'github';
  readonly name = 'issue_opened';
  readonly description = 'A new issue is opened.';
  readonly params: ObjectSchema = {
    type: 'object',
    required: ['repository'],
    properties: { repository: { type: 'string' } },
  };
  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      number: { type: 'integer' },
      url: { type: 'string', format: 'uri' },
      labels: { type: 'array', items: { type: 'string' } },
      author: {
        type: 'object',
        properties: { login: { type: 'string' } },
      },
    },
  };

  poll(): Promise<PollResult> {
    return Promise.resolve({ events: [], cursor: null });
  }
}

abstract class FakeReaction implements ReactionNode {
  readonly kind = 'reaction';
  abstract readonly service: string;
  abstract readonly name: string;
  abstract readonly params: ObjectSchema;
  abstract readonly output: ObjectSchema;
  readonly description = 'Test reaction.';

  execute(): Promise<Record<string, unknown>> {
    return Promise.resolve({});
  }
}

@Injectable()
export class FakePostMessage extends FakeReaction {
  readonly service = 'discord';
  readonly name = 'post_message';
  readonly params: ObjectSchema = {
    type: 'object',
    required: ['channel', 'content'],
    properties: {
      channel: { type: 'string' },
      content: { type: 'string' },
      mode: { type: 'string', enum: ['plain', 'embed'] },
    },
  };
  readonly output: ObjectSchema = {
    type: 'object',
    properties: { message_id: { type: 'string' } },
  };
}

@Injectable()
export class FakeCreateEvent extends FakeReaction {
  readonly service = 'google_calendar';
  readonly name = 'create_event';
  readonly params: ObjectSchema = {
    type: 'object',
    required: ['title', 'start'],
    properties: {
      title: { type: 'string' },
      start: { type: 'string' },
      duration: { type: 'number' },
      attendees: { type: 'array', items: { type: 'string' } },
    },
  };
  readonly output: ObjectSchema = {
    type: 'object',
    properties: { start: { type: 'string' }, id: { type: 'string' } },
  };
}

@Injectable()
export class FakeCommentIssue extends FakeReaction {
  readonly service = 'github';
  readonly name = 'comment_issue';
  readonly params: ObjectSchema = {
    type: 'object',
    required: ['issue', 'body'],
    properties: { issue: { type: 'integer' }, body: { type: 'string' } },
  };
  readonly output: ObjectSchema = {
    type: 'object',
    properties: { url: { type: 'string' } },
  };
}

export const DEMO_NODES: Type<AreaNode>[] = [
  FakeIssueOpened,
  FakePostMessage,
  FakeCreateEvent,
  FakeCommentIssue,
];
