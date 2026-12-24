const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const RELATIVE = /^in (\d{1,6}) minutes?$/i;
const DAY_AND_TIME = /^(today|tomorrow) (\d{1,2}):(\d{2})$/i;
const ISO =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/i;

/**
 * When an event starts, as written by the user:
 * - `instant`: a known moment;
 * - `local`: a date and time on the clock of the calendar, kept as if it
 *   were UTC, until the calendar's time zone is known;
 * - `day`: a time today (0) or tomorrow (1) in that time zone.
 */
export type EventStart =
  | { kind: 'instant'; at: number }
  | { kind: 'local'; wallTime: number }
  | { kind: 'day'; inDays: 0 | 1; timeOfDay: number };

function timeOfDay(hours: string, minutes: string): number | null {
  const [h, m] = [Number(hours), Number(minutes)];
  return h < 24 && m < 60 ? (h * 60 + m) * MINUTE_MS : null;
}

/** Reads one of the accepted formats, or returns `null`. */
export function parseEventStart(text: string, now: number): EventStart | null {
  const value = text.trim();

  const relative = RELATIVE.exec(value);
  if (relative) {
    return { kind: 'instant', at: now + Number(relative[1]) * MINUTE_MS };
  }

  const day = DAY_AND_TIME.exec(value);
  if (day) {
    const time = timeOfDay(day[2], day[3]);
    if (time === null) return null;
    const inDays = day[1].toLowerCase() === 'today' ? 0 : 1;
    return { kind: 'day', inDays, timeOfDay: time };
  }

  const iso = ISO.exec(value);
  if (!iso) return null;
  const [, year, month, date, hours, minutes, seconds = '00', offset] = iso;
  const wallTime = Date.parse(
    `${year}-${month}-${date}T${hours}:${minutes}:${seconds}Z`,
  );
  // A date that does not exist (30 February) is invalid or moves to another day.
  if (
    Number.isNaN(wallTime) ||
    new Date(wallTime).getUTCDate() !== Number(date)
  ) {
    return null;
  }
  if (offset === undefined) return { kind: 'local', wallTime };
  const at = Date.parse(value.toUpperCase());
  return Number.isNaN(at) ? null : { kind: 'instant', at };
}

/** What the clock of `timeZone` shows at `instant`, as if it were UTC. */
function wallTimeAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
}

/** The moment the clock of `timeZone` shows `wallTime`. */
function instantOf(wallTime: number, timeZone: string): number {
  const offsetAt = (instant: number) => wallTimeAt(instant, timeZone) - instant;
  // The offset at the guess is the right one unless the clocks change nearby.
  const guess = wallTime - offsetAt(wallTime);
  return wallTime - offsetAt(guess);
}

/** The moment of a `local` or `day` start in the calendar's time zone. */
export function resolveEventStart(
  start: EventStart,
  timeZone: string,
  now: number,
): number {
  switch (start.kind) {
    case 'instant':
      return start.at;
    case 'local':
      return instantOf(start.wallTime, timeZone);
    case 'day': {
      const today = Math.floor(wallTimeAt(now, timeZone) / DAY_MS) * DAY_MS;
      return instantOf(
        today + start.inDays * DAY_MS + start.timeOfDay,
        timeZone,
      );
    }
  }
}
