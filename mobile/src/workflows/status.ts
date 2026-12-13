import { format, language, strings } from '../i18n';
import type { Workflow } from './describe';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * Short status line of a workflow card, from its state and its last run: "paused",
 * "never run", "running", "12 min ago", "failed · 2 h ago"…
 *
 * @param workflow Workflow to describe.
 * @param now Current date; tests pass a fixed one.
 * @returns The status line, in the app language.
 */
export function workflowStatus(workflow: Workflow, now: Date = new Date()): string {
  if (!workflow.enabled)
    return strings.workflowPaused;
  const run = workflow.lastRun;
  if (run === null)
    return strings.workflowNeverRun;
  if (run.status === 'running')
    return strings.workflowRunning;
  const when = timeAgo(new Date(run.finishedAt ?? run.startedAt), now);
  return run.status === 'failed' ? `${strings.workflowFailed} · ${when}` : when;
}

/**
 * Says how long ago a date was: "just now", "12 min ago", "2 h ago" the same day,
 * "yesterday, 18:40", then the day and month.
 *
 * @param date Past date.
 * @param now Current date.
 * @returns The relative time, in the app language.
 */
export function timeAgo(date: Date, now: Date): string {
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE)
    return strings.justNow;
  if (elapsed < HOUR)
    return format(strings.minutesAgo, { n: Math.floor(elapsed / MINUTE) });
  if (sameDay(date, now))
    return format(strings.hoursAgo, { n: Math.floor(elapsed / HOUR) });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday))
    return format(strings.yesterdayAt, { time: clock(date) });
  return date.toLocaleDateString(language, { day: 'numeric', month: 'short' });
}

/**
 * @param a First date.
 * @param b Second date.
 * @returns Whether both dates are on the same local calendar day.
 */
function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

/**
 * @param date A date.
 * @returns Its local time as `HH:MM`.
 */
function clock(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
