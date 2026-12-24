import { parseEventStart, resolveEventStart } from './event-start.js';

const PARIS = 'Europe/Paris';

function resolve(text: string, now: string, timeZone = PARIS): string | null {
  const nowMs = Date.parse(now);
  const start = parseEventStart(text, nowMs);
  return (
    start && new Date(resolveEventStart(start, timeZone, nowMs)).toISOString()
  );
}

describe('event start', () => {
  const now = '2027-01-18T09:00:00Z';

  it.each([
    ['in 30 minutes', '2027-01-18T09:30:00.000Z'],
    ['In 1 minute', '2027-01-18T09:01:00.000Z'],
    ['today 18:30', '2027-01-18T17:30:00.000Z'],
    [' tomorrow 9:05 ', '2027-01-19T08:05:00.000Z'],
    ['2027-07-01T10:00', '2027-07-01T08:00:00.000Z'],
    ['2027-07-01T10:00:30', '2027-07-01T08:00:30.000Z'],
    ['2027-07-01T10:00:00Z', '2027-07-01T10:00:00.000Z'],
    ['2027-07-01T10:00:00.000-05:00', '2027-07-01T15:00:00.000Z'],
  ])('reads "%s" in the time zone of the calendar', (text, expected) => {
    expect(resolve(text, now)).toBe(expected);
  });

  it('takes the day of the calendar, not the day in UTC', () => {
    // 00:30 on 19 January in Paris.
    expect(resolve('today 10:00', '2027-01-18T23:30:00Z')).toBe(
      '2027-01-19T09:00:00.000Z',
    );
    // Still 17 January in New York.
    expect(
      resolve('tomorrow 10:00', '2027-01-18T03:00:00Z', 'America/New_York'),
    ).toBe('2027-01-18T15:00:00.000Z');
  });

  it('follows a clock change between now and the event', () => {
    // Paris moves to UTC+2 on 28 March 2027 at 01:00 UTC.
    expect(resolve('tomorrow 10:00', '2027-03-27T12:00:00Z')).toBe(
      '2027-03-28T08:00:00.000Z',
    );
    expect(resolve('today 01:30', '2027-03-28T10:00:00Z')).toBe(
      '2027-03-28T00:30:00.000Z',
    );
  });

  it.each([
    '',
    'soon',
    'tomorrow',
    'tomorrow 25:00',
    'today 10:60',
    'in -5 minutes',
    '2027-02-30T10:00',
    '2027-13-01T10:00',
    '2027-01-18',
    '2027-01-18T10:00:00+99:00',
  ])('refuses "%s"', (text) => {
    expect(parseEventStart(text, Date.parse(now))).toBeNull();
  });
});
