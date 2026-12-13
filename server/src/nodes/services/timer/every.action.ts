import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { ActionNode, PollResult } from '../../node.types.js';
import { TIMER } from './timer.info.js';

interface EveryParams {
  every_minutes: number;
}

interface EveryOutput {
  time: string;
  tick: number;
}

function readCursor(
  cursor: Record<string, unknown> | null,
): { at: number; tick: number } | null {
  if (typeof cursor?.at === 'number' && typeof cursor.tick === 'number') {
    return { at: cursor.at, tick: cursor.tick };
  }
  return null;
}

@Injectable()
export class TimerEveryAction implements ActionNode<EveryParams, EveryOutput> {
  readonly kind = 'action';
  readonly service: string = TIMER.name;
  readonly serviceInfo = TIMER;
  readonly name: string = 'every';
  readonly displayName = 'Every N minutes';
  readonly description = 'A given number of minutes has passed.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['every_minutes'],
    properties: {
      every_minutes: {
        type: 'integer',
        description: 'Minutes between two events (1 or more)',
      },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      time: { type: 'string', format: 'date-time', description: 'Event time' },
      tick: { type: 'integer', description: 'Number of events so far' },
    },
  };

  poll(
    params: EveryParams,
    cursor: Record<string, unknown> | null,
  ): Promise<PollResult<EveryOutput>> {
    const minutes = Number(params.every_minutes);
    if (!Number.isInteger(minutes) || minutes < 1) {
      return Promise.reject(
        new Error('every_minutes must be an integer of 1 or more'),
      );
    }
    const now = Date.now();
    const previous = readCursor(cursor);
    if (previous === null) {
      return Promise.resolve({ events: [], cursor: { at: now, tick: 0 } });
    }
    if (now - previous.at < minutes * 60_000) {
      return Promise.resolve({ events: [], cursor: previous });
    }
    const tick = previous.tick + 1;
    return Promise.resolve({
      events: [
        {
          externalId: `${tick}`,
          payload: { time: new Date(now).toISOString(), tick },
        },
      ],
      cursor: { at: now, tick },
    });
  }
}
