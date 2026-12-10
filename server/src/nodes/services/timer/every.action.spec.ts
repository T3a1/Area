import { checkSchema, validateValue } from '../../node-schema.js';
import { TimerEveryAction } from './every.action.js';

const T0 = new Date('2026-12-10T10:00:00.000Z');
const minutes = (n: number) => new Date(T0.getTime() + n * 60_000);

describe('timer.every', () => {
  const node = new TimerEveryAction();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('declares valid schemas', () => {
    expect(checkSchema(node.params, 'params')).toEqual([]);
    expect(checkSchema(node.output, 'output')).toEqual([]);
    expect(validateValue(node.params, { every_minutes: 5 }, 'params')).toEqual(
      [],
    );
    expect(validateValue(node.params, {}, 'params')).not.toEqual([]);
  });

  it('returns no event on the first poll, only the starting cursor', async () => {
    await expect(node.poll({ every_minutes: 5 }, null)).resolves.toEqual({
      events: [],
      cursor: { at: T0.getTime(), tick: 0 },
    });
  });

  it('returns nothing before the interval has passed and keeps the cursor', async () => {
    const cursor = { at: T0.getTime(), tick: 0 };
    vi.setSystemTime(minutes(4));

    await expect(node.poll({ every_minutes: 5 }, cursor)).resolves.toEqual({
      events: [],
      cursor,
    });
  });

  it('returns one event once the interval has passed', async () => {
    vi.setSystemTime(minutes(5));

    const result = await node.poll(
      { every_minutes: 5 },
      { at: T0.getTime(), tick: 0 },
    );

    expect(result.events).toEqual([
      {
        externalId: '1',
        payload: { time: minutes(5).toISOString(), tick: 1 },
      },
    ]);
    expect(result.cursor).toEqual({ at: minutes(5).getTime(), tick: 1 });
    expect(
      validateValue(node.output, result.events[0].payload, 'output'),
    ).toEqual([]);
  });

  it('fires once, not once per missed interval, after a long pause', async () => {
    vi.setSystemTime(minutes(60));

    const result = await node.poll(
      { every_minutes: 5 },
      { at: T0.getTime(), tick: 3 },
    );

    expect(result.events.map((e) => e.externalId)).toEqual(['4']);
  });

  it('gives a new external id on every event', async () => {
    let cursor: Record<string, unknown> | null = null;
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const result = await node.poll({ every_minutes: 1 }, cursor);
      ids.push(...result.events.map((e) => e.externalId));
      cursor = result.cursor;
      vi.advanceTimersByTime(60_000);
    }
    expect(ids).toEqual(['1', '2', '3']);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects every_minutes = %s', async (n) => {
    await expect(node.poll({ every_minutes: n }, null)).rejects.toThrow(
      'every_minutes',
    );
  });
});
