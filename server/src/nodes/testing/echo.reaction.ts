import { Injectable } from '@nestjs/common';
import type { NodeContext, ReactionNode } from '../node.types.js';
import type { ObjectSchema } from '../node-schema.js';

interface EchoParams {
  text: string;
  times?: number;
}

interface EchoOutput {
  text: string;
}

/** Test-only REAction: returns its text, repeated. Not in `nodes.list.ts`. */
@Injectable()
export class EchoReaction implements ReactionNode<EchoParams, EchoOutput> {
  readonly kind = 'reaction';
  readonly service: string = 'test';
  readonly name: string = 'echo';
  readonly displayName = 'Echo';
  readonly description = 'Returns the given text.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['text'],
    properties: {
      text: { type: 'string', description: 'Text to return' },
      times: { type: 'integer', description: 'How many times to repeat it' },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: { text: { type: 'string' } },
  };

  execute(params: EchoParams, _context: NodeContext): Promise<EchoOutput> {
    return Promise.resolve({ text: params.text.repeat(params.times ?? 1) });
  }
}
