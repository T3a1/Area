import { checkSchema, validateValue } from '../../node-schema.js';
import { GoogleCalendarCreateEventReaction } from './create-event.reaction.js';
import {
  GoogleCalendarApi,
  GoogleCalendarApiError,
} from './google-calendar-api.js';

const context = { userId: 'u1' };

function setup() {
  const get = vi.fn(async () => ({ timeZone: 'Europe/Paris' }));
  const post = vi.fn(
    async (_userId: string, _path: string, body: Record<string, unknown>) => ({
      id: 'e1',
      htmlLink: 'https://www.google.com/calendar/event?eid=e1',
      ...body,
    }),
  );
  const node = new GoogleCalendarCreateEventReaction({
    get,
    post,
  } as unknown as GoogleCalendarApi);
  return { node, get, post };
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-18T09:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('google_calendar.create_event', () => {
  it('declares valid schemas', () => {
    const { node } = setup();
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(
      validateValue(
        node.params,
        {
          title: 'Fix',
          start: 'tomorrow 10:00',
          duration_minutes: 30,
          description: 'd',
          location: 'l',
        },
        'params',
      ),
    ).toEqual([]);
    expect(validateValue(node.params, { title: 'Fix' }, 'params')).not.toEqual(
      [],
    );
  });

  it('creates the event in the time zone of the calendar', async () => {
    const { node, post } = setup();

    const output = await node.execute(
      {
        title: 'Fix the bug',
        start: 'tomorrow 10:00',
        duration_minutes: 30,
        description: 'Notes',
        location: 'Room 1',
      },
      context,
    );

    expect(post).toHaveBeenCalledWith('u1', '/calendars/primary/events', {
      summary: 'Fix the bug',
      description: 'Notes',
      location: 'Room 1',
      start: { dateTime: '2027-01-19T09:00:00.000Z' },
      end: { dateTime: '2027-01-19T09:30:00.000Z' },
    });
    expect(output).toEqual({
      id: 'e1',
      title: 'Fix the bug',
      start: '2027-01-19T09:00:00.000Z',
      end: '2027-01-19T09:30:00.000Z',
      url: 'https://www.google.com/calendar/event?eid=e1',
    });
    expect(validateValue(node.output, output, 'output')).toEqual([]);
  });

  it('lasts one hour by default and skips the time zone when not needed', async () => {
    const { node, get } = setup();

    const output = await node.execute(
      { title: 'Call', start: 'in 30 minutes' },
      context,
    );

    expect(output.start).toBe('2027-01-18T09:30:00.000Z');
    expect(output.end).toBe('2027-01-18T10:30:00.000Z');
    expect(get).not.toHaveBeenCalled();
  });

  it.each([
    [{ title: ' ', start: 'in 5 minutes' }, 'title'],
    [{ title: 't', start: 'next week' }, 'start'],
    [{ title: 't', start: 'in 5 minutes', duration_minutes: 0 }, 'duration'],
    [{ title: 't', start: 'in 5 minutes', duration_minutes: 1.5 }, 'duration'],
  ])('rejects %j before any call', async (params, message) => {
    const { node, get, post } = setup();

    await expect(node.execute(params, context)).rejects.toThrow(message);
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('fails the step when Google refuses the event', async () => {
    const { node, post } = setup();
    post.mockRejectedValue(new GoogleCalendarApiError(403, 'answered 403'));

    await expect(
      node.execute({ title: 't', start: 'in 5 minutes' }, context),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('creates nothing when the time zone cannot be read', async () => {
    const { node, get, post } = setup();
    get.mockRejectedValue(new GoogleCalendarApiError(500, 'answered 500'));

    await expect(
      node.execute({ title: 't', start: 'today 18:00' }, context),
    ).rejects.toMatchObject({ status: 500 });
    expect(post).not.toHaveBeenCalled();
  });
});
