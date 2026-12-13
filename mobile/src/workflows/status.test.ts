import { format, strings } from '../i18n';
import { workflow } from './fixtures';
import { timeAgo, workflowStatus } from './status';

/** Fixed "now": 13 December 2026, 15:00 local time. */
const NOW = new Date(2026, 11, 13, 15, 0);

/**
 * @param minutes Minutes before `NOW`.
 * @returns The date, as an ISO string.
 */
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60 * 1000).toISOString();

describe('workflowStatus', () => {
  test('says a disabled workflow is paused', () => {
    expect(workflowStatus(workflow({ enabled: false }), NOW)).toBe(strings.workflowPaused);
  });

  test('says a workflow never ran', () => {
    expect(workflowStatus(workflow(), NOW)).toBe(strings.workflowNeverRun);
  });

  test('says a workflow is running', () => {
    const lastRun = { status: 'running' as const, startedAt: ago(1), finishedAt: null, needsReconnect: null };
    expect(workflowStatus(workflow({ lastRun }), NOW)).toBe(strings.workflowRunning);
  });

  test('says when the last run succeeded', () => {
    const lastRun = { status: 'succeeded' as const, startedAt: ago(13), finishedAt: ago(12), needsReconnect: null };
    expect(workflowStatus(workflow({ lastRun }), NOW)).toBe(format(strings.minutesAgo, { n: 12 }));
  });

  test('says when the last run failed', () => {
    const lastRun = { status: 'failed' as const, startedAt: ago(121), finishedAt: ago(120), needsReconnect: null };
    expect(workflowStatus(workflow({ lastRun }), NOW)).toBe(
      `${strings.workflowFailed} · ${format(strings.hoursAgo, { n: 2 })}`,
    );
  });
});

describe('timeAgo', () => {
  test('just now under a minute', () => {
    expect(timeAgo(new Date(ago(0.5)), NOW)).toBe(strings.justNow);
  });

  test('in hours the same day', () => {
    expect(timeAgo(new Date(2026, 11, 13, 9, 30), NOW)).toBe(format(strings.hoursAgo, { n: 5 }));
  });

  test('yesterday with the time', () => {
    expect(timeAgo(new Date(2026, 11, 12, 18, 40), NOW)).toBe(
      format(strings.yesterdayAt, { time: '18:40' }),
    );
  });

  test('day and month before yesterday', () => {
    expect(timeAgo(new Date(2026, 11, 2, 10, 0), NOW)).toMatch(/2/);
  });
});
