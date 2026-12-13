import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { NodeContext, ReactionNode } from '../../node.types.js';
import { GmailApi, GmailApiError } from './gmail-api.js';
import { GMAIL } from './gmail.info.js';

const ADDRESS = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

interface SendParams {
  to: string;
  subject: string;
  body: string;
}

interface SendOutput {
  id: string;
  thread_id: string;
}

interface GmailMessage {
  id: string;
  threadId: string;
}

function encodedWord(text: string): string {
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
}

export function buildMessage(params: SendParams): string {
  return [
    `To: ${params.to}`,
    `Subject: ${encodedWord(params.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(params.body, 'utf8')
      .toString('base64')
      .replace(/(.{76})/g, '$1\r\n'),
  ].join('\r\n');
}

@Injectable()
export class GmailSendReaction implements ReactionNode<SendParams, SendOutput> {
  readonly kind = 'reaction';
  readonly service: string = GMAIL.name;
  readonly serviceInfo = GMAIL;
  readonly name: string = 'send';
  readonly displayName = 'Send an email';
  readonly description = 'Sends an email from the connected Gmail account.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['to', 'subject', 'body'],
    properties: {
      to: { type: 'string', format: 'email', description: 'Recipient address' },
      subject: { type: 'string', description: 'Subject of the email' },
      body: { type: 'string', description: 'Text of the email' },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Id of the sent message' },
      thread_id: { type: 'string', description: 'Id of its thread' },
    },
  };

  constructor(private readonly gmail: GmailApi) {}

  async execute(params: SendParams, context: NodeContext): Promise<SendOutput> {
    if (typeof params.to !== 'string' || !ADDRESS.test(params.to)) {
      throw new GmailApiError(400, 'to must be one email address');
    }
    if (
      typeof params.subject !== 'string' ||
      params.subject.trim() === '' ||
      /[\r\n]/.test(params.subject)
    ) {
      throw new GmailApiError(
        400,
        'subject must be one non-empty line of text',
      );
    }
    if (typeof params.body !== 'string') {
      throw new GmailApiError(400, 'body must be text');
    }

    const raw = Buffer.from(buildMessage(params), 'utf8').toString('base64url');
    const sent = await this.gmail.post<GmailMessage>(
      context.userId,
      '/users/me/messages/send',
      { raw },
    );
    return { id: sent.id, thread_id: sent.threadId };
  }
}
