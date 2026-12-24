import { Injectable } from '@nestjs/common';
import type { ObjectSchema } from '../../node-schema.js';
import type { ActionNode, NodeContext, PollResult } from '../../node.types.js';
import {
  EVENTS_PATH,
  GoogleCalendarApi,
  GoogleCalendarApiError,
  type GoogleEvent,
  type GoogleEventList,
} from './google-calendar-api.js';
import { GOOGLE_CALENDAR } from './google-calendar.info.js';

const MAX_MINUTES_BEFORE = 24 * 60;

interface EventStartingParams {
  minutes_before: number;
}

interface EventStartingOutput {
  id: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  url: string;
}

/** The upcoming events already reported: `externalId` → start (ms). */
type Seen = Record<string, number>;

interface UpcomingEvent {
  externalId: string;
  startMs: number;
  payload: EventStartingOutput;
}

function readCursor(cursor: Record<string, unknown> | null): Seen | null {
  const seen = cursor?.seen;
  return seen !== null && typeof seen === 'object' ? (seen as Seen) : null;
}

/** `null` for an all-day event, which has no start time. */
function upcomingEvent(event: GoogleEvent): UpcomingEvent | null {
  const start = event.start?.dateTime;
  if (start === undefined || event.status === 'cancelled') return null;
  const startMs = Date.parse(start);
  return {
    // With its start, so that an event moved to another time fires again.
    externalId: `${event.id}:${startMs}`,
    startMs,
    payload: {
      id: event.id,
      title: event.summary ?? '',
      description: event.description ?? '',
      location: event.location ?? '',
      start,
      end: event.end?.dateTime ?? start,
      url: event.htmlLink ?? '',
    },
  };
}

/**
 * The cursor holds the events already reported, not a date: an event created
 * or moved shortly before its start is then still found. An event that starts
 * while the server is down does not fire: the reminder would come too late.
 */
@Injectable()
export class GoogleCalendarEventStartingAction implements ActionNode<
  EventStartingParams,
  EventStartingOutput
> {
  readonly kind = 'action';
  readonly service: string = GOOGLE_CALENDAR.name;
  readonly serviceInfo = GOOGLE_CALENDAR;
  readonly name: string = 'event_starting';
  readonly displayName = 'Event about to start';
  readonly description =
    'An event of the main calendar starts in a given number of minutes.';

  readonly params: ObjectSchema = {
    type: 'object',
    required: ['minutes_before'],
    properties: {
      minutes_before: {
        type: 'integer',
        description: `Minutes before the start of the event (1 to ${MAX_MINUTES_BEFORE})`,
      },
    },
  };

  readonly output: ObjectSchema = {
    type: 'object',
    properties: {
      id: { type: 'string', description: 'Id of the event' },
      title: { type: 'string', description: 'Title of the event' },
      description: { type: 'string', description: 'Notes of the event' },
      location: { type: 'string', description: 'Place of the event' },
      start: { type: 'string', format: 'date-time', description: 'Start' },
      end: { type: 'string', format: 'date-time', description: 'End' },
      url: { type: 'string', format: 'uri', description: 'Event page' },
    },
  };

  constructor(private readonly calendar: GoogleCalendarApi) {}

  async poll(
    params: EventStartingParams,
    cursor: Record<string, unknown> | null,
    context: NodeContext,
  ): Promise<PollResult<EventStartingOutput>> {
    const minutes = params.minutes_before;
    if (
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > MAX_MINUTES_BEFORE
    ) {
      throw new GoogleCalendarApiError(
        400,
        `minutes_before must be an integer from 1 to ${MAX_MINUTES_BEFORE}`,
      );
    }
    const now = Date.now();
    const until = now + minutes * 60_000;
    const upcoming = (await this.eventsBetween(context.userId, now, until))
      .map(upcomingEvent)
      .filter((e): e is UpcomingEvent => e !== null)
      // Google also returns the events in progress.
      .filter((e) => e.startMs > now && e.startMs <= until)
      .sort((a, b) => a.startMs - b.startMs);

    const previous = readCursor(cursor);
    // Keep the reported events until they start, even if this answer lacks one.
    const seen: Seen = Object.fromEntries([
      ...Object.entries(previous ?? {}).filter(([, start]) => start > now),
      ...upcoming.map((e) => [e.externalId, e.startMs] as const),
    ]);
    if (previous === null) return { events: [], cursor: { seen } };

    const events = upcoming
      .filter((e) => !Object.hasOwn(previous, e.externalId))
      .map(({ externalId, payload }) => ({ externalId, payload }));
    return { events, cursor: { seen } };
  }

  private async eventsBetween(
    userId: string,
    from: number,
    to: number,
  ): Promise<GoogleEvent[]> {
    const events: GoogleEvent[] = [];
    let pageToken: string | undefined;
    do {
      const page = await this.calendar.get<GoogleEventList>(
        userId,
        EVENTS_PATH,
        {
          timeMin: new Date(from).toISOString(),
          timeMax: new Date(to).toISOString(),
          // One entry per occurrence of a recurring event, each with its own id.
          singleEvents: 'true',
          orderBy: 'startTime',
          maxResults: '250',
          ...(pageToken === undefined ? {} : { pageToken }),
        },
      );
      events.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken !== undefined);
    return events;
  }
}
