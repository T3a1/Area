import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { NodeContext, ReactionNode } from '../../node.types.js';
import {
  parseEventStart,
  resolveEventStart,
  type EventStart,
} from './event-start.js';
import {
  EVENTS_PATH,
  GoogleCalendarApi,
  GoogleCalendarApiError,
  type GoogleEvent,
  type GoogleEventList,
} from './google-calendar-api.js';
import { GOOGLE_CALENDAR } from './google-calendar.info.js';

const DEFAULT_DURATION_MINUTES = 60;
/** Four weeks: longer than any meeting, short enough to catch a mistake. */
const MAX_DURATION_MINUTES = 28 * 24 * 60;

interface CreateEventParams {
  title: string;
  start: string;
  duration_minutes?: number;
  description?: string;
  location?: string;
}

interface CreateEventOutput {
  id: string;
  title: string;
  start: string;
  end: string;
  url: string;
}

@Injectable()
export class GoogleCalendarCreateEventReaction implements ReactionNode<
  CreateEventParams,
  CreateEventOutput
> {
  readonly kind = 'reaction';
  readonly service: string = GOOGLE_CALENDAR.name;
  readonly serviceInfo = GOOGLE_CALENDAR;
  readonly name: string = 'create_event';
  readonly displayName = 'Create an event';
  readonly description =
    'Creates an event in the main calendar of the connected Google account.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['title', 'start'],
    properties: {
      title: { type: 'string', description: 'Title of the event' },
      // No `format: date-time`: a client could then offer only a date picker.
      start: {
        type: 'string',
        description:
          'Start: "tomorrow 10:00", "today 18:30", "in 30 minutes" or a date such as "2027-01-18T10:00", in the time zone of the calendar',
      },
      duration_minutes: {
        type: 'integer',
        description: `Length in minutes (${DEFAULT_DURATION_MINUTES} by default)`,
      },
      description: { type: 'string', description: 'Notes of the event' },
      location: { type: 'string', description: 'Place of the event' },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Id of the created event' },
      title: { type: 'string', description: 'Title of the event' },
      start: { type: 'string', format: 'date-time', description: 'Start' },
      end: { type: 'string', format: 'date-time', description: 'End' },
      url: { type: 'string', format: 'uri', description: 'Event page' },
    },
  };

  constructor(private readonly calendar: GoogleCalendarApi) {}

  async execute(
    params: CreateEventParams,
    context: NodeContext,
  ): Promise<CreateEventOutput> {
    if (typeof params.title !== 'string' || params.title.trim() === '') {
      throw new GoogleCalendarApiError(400, 'title must be a non-empty text');
    }
    const duration = params.duration_minutes ?? DEFAULT_DURATION_MINUTES;
    if (
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > MAX_DURATION_MINUTES
    ) {
      throw new GoogleCalendarApiError(
        400,
        `duration_minutes must be an integer from 1 to ${MAX_DURATION_MINUTES}`,
      );
    }
    const now = Date.now();
    const parsed =
      typeof params.start === 'string'
        ? parseEventStart(params.start, now)
        : null;
    if (parsed === null) {
      throw new GoogleCalendarApiError(
        400,
        'start must look like "tomorrow 10:00", "today 18:30", "in 30 minutes" or "2027-01-18T10:00"',
      );
    }

    const startMs = await this.startOf(parsed, now, context.userId);
    const start = new Date(startMs).toISOString();
    const end = new Date(startMs + duration * 60_000).toISOString();
    const created = await this.calendar.post<GoogleEvent>(
      context.userId,
      EVENTS_PATH,
      {
        summary: params.title,
        description: params.description,
        location: params.location,
        start: { dateTime: start },
        end: { dateTime: end },
      },
    );
    return {
      id: created.id,
      title: created.summary ?? params.title,
      start: created.start?.dateTime ?? start,
      end: created.end?.dateTime ?? end,
      url: created.htmlLink ?? '',
    };
  }

  /** Asks Google for the calendar's time zone only when `start` needs it. */
  private async startOf(
    start: EventStart,
    now: number,
    userId: string,
  ): Promise<number> {
    if (start.kind === 'instant') return start.at;
    // The list of events carries the time zone, within the same OAuth scope.
    const { timeZone } = await this.calendar.get<GoogleEventList>(
      userId,
      EVENTS_PATH,
      { maxResults: '1', fields: 'timeZone' },
    );
    return resolveEventStart(start, timeZone ?? 'UTC', now);
  }
}
