import { checkSchema, validateValue } from '../../node-schema.js';
import { GoogleCalendarEventStartingAction } from './event-starting.action.js';
import {
  GoogleCalendarApi,
  type GoogleEvent,
  type GoogleEventList,
} from './google-calendar-api.js';

const context = { userId: 'u1' };
const params = { minutes_before: 15 };
const NOW = Date.parse('2027-01-18T09:00:00Z');
const NOTHING_SEEN = { seen: {} };

function inMinutes(minutes: number): string {
  return new Date(NOW + minutes * 60_000).toISOString();
}

function event(
  id: string,
  startsIn: number,
  extra: Partial<GoogleEvent> = {},
): GoogleEvent {
  return {
    id,
    status: 'confirmed',
    summary: `Event ${id}`,
    description: 'Notes',
    location: 'Room 1',
    htmlLink: `https://www.google.com/calendar/event?eid=${id}`,
    start: { dateTime: inMinutes(startsIn) },
    end: { dateTime: inMinutes(startsIn + 60) },
    ...extra,
  };
}

function setup(...items: GoogleEvent[]) {
  const get = vi.fn(
    async (
      _userId: string,
      _path: string,
      _query: Record<string, string>,
    ): Promise<GoogleEventList> => ({ items }),
  );
  const node = new GoogleCalendarEventStartingAction({
    get,
  } as unknown as GoogleCalendarApi);
  const ids = async (cursor: Record<string, unknown> | null) =>
    (await node.poll(params, cursor, context)).events.map((e) => e.payload.id);
  return { node, get, ids };
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('google_calendar.event_starting', () => {
  it('declares valid schemas', () => {
    const { node } = setup();
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(validateValue(node.params, params, 'params')).toEqual([]);
    expect(validateValue(node.params, {}, 'params')).not.toEqual([]);
  });

  it('returns no event on the first poll, and does not report it later', async () => {
    const { node, ids } = setup(event('a', 10));

    const first = await node.poll(params, null, context);

    expect(first.events).toEqual([]);
    await expect(ids(first.cursor)).resolves.toEqual([]);
  });

  it('returns the events about to start, soonest first', async () => {
    const { node } = setup(event('b', 12), event('a', 10));

    const result = await node.poll(params, NOTHING_SEEN, context);

    expect(result.events.map((e) => e.payload.id)).toEqual(['a', 'b']);
    expect(result.events[0]).toEqual({
      externalId: `a:${NOW + 10 * 60_000}`,
      payload: {
        id: 'a',
        title: 'Event a',
        description: 'Notes',
        location: 'Room 1',
        start: inMinutes(10),
        end: inMinutes(70),
        url: 'https://www.google.com/calendar/event?eid=a',
      },
    });
    expect(
      validateValue(node.output, result.events[0].payload, 'output'),
    ).toEqual([]);
  });

  it('publishes each event once, with a stable externalId', async () => {
    const { node, ids } = setup(event('a', 10));

    const first = await node.poll(params, NOTHING_SEEN, context);
    // The same poll again, as after a crash before the cursor was saved.
    const replay = await node.poll(params, NOTHING_SEEN, context);

    expect(replay.events).toEqual(first.events);
    vi.advanceTimersByTime(60_000);
    await expect(ids(first.cursor)).resolves.toEqual([]);
  });

  it('finds an event created later than others already reported', async () => {
    const before = setup(event('a', 14));
    const { cursor } = await before.node.poll(params, NOTHING_SEEN, context);

    const after = setup(event('late', 3), event('a', 14));

    await expect(after.ids(cursor)).resolves.toEqual(['late']);
  });

  it('fires again for an event moved to another time', async () => {
    const before = setup(event('a', 5));
    const { cursor } = await before.node.poll(params, NOTHING_SEEN, context);

    await expect(setup(event('a', 12)).ids(cursor)).resolves.toEqual(['a']);
  });

  it('fires once per occurrence of a recurring event', async () => {
    const { ids, get } = setup(event('r_1', 5), event('r_2', 10));

    await expect(ids(NOTHING_SEEN)).resolves.toEqual(['r_1', 'r_2']);
    expect(get.mock.calls[0][2]).toMatchObject({ singleEvents: 'true' });
  });

  it('ignores all-day, cancelled, started and too distant events', async () => {
    const { ids } = setup(
      event('day', 0, { start: { date: '2027-01-18' } }),
      event('cancelled', 5, { status: 'cancelled' }),
      event('started', -5),
      event('later', 16),
    );

    await expect(ids(NOTHING_SEEN)).resolves.toEqual([]);
  });

  it('forgets an event once it has started', async () => {
    const { node } = setup();

    const { cursor } = await node.poll(
      params,
      { seen: { old: NOW - 1, next: NOW + 1 } },
      context,
    );

    expect(cursor).toEqual({ seen: { next: NOW + 1 } });
  });

  it('asks Google for the window and reads every page', async () => {
    const { ids, get } = setup();
    get
      .mockResolvedValueOnce({ items: [event('a', 5)], nextPageToken: 'p2' })
      .mockResolvedValueOnce({ items: [event('b', 6)] });

    await expect(ids(NOTHING_SEEN)).resolves.toEqual(['a', 'b']);

    expect(get.mock.calls[0]).toEqual([
      'u1',
      '/calendars/primary/events',
      expect.objectContaining({
        timeMin: inMinutes(0),
        timeMax: inMinutes(15),
      }),
    ]);
    expect(get.mock.calls[1][2]).toMatchObject({ pageToken: 'p2' });
  });

  it('handles an event without title, notes or place', async () => {
    const { node } = setup({ id: 'a', start: { dateTime: inMinutes(5) } });

    const { events } = await node.poll(params, NOTHING_SEEN, context);

    expect(events[0].payload).toMatchObject({
      title: '',
      description: '',
      location: '',
      end: inMinutes(5),
    });
  });

  it.each([0, 1.5, 1441])(
    'rejects minutes_before = %d before any call',
    async (minutes) => {
      const { node, get } = setup();

      await expect(
        node.poll({ minutes_before: minutes }, null, context),
      ).rejects.toThrow('minutes_before');
      expect(get).not.toHaveBeenCalled();
    },
  );

  it('lets a Google failure through, so the scheduler keeps the cursor', async () => {
    const { node, get } = setup();
    get.mockRejectedValue(new Error('Google Calendar answered 500'));

    await expect(node.poll(params, NOTHING_SEEN, context)).rejects.toThrow(
      '500',
    );
  });
});
