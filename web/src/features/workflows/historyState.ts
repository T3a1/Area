import type { Run, Workflow } from './workflowState.ts'

// The history page (mockup 12): the runs of every workflow, newest first.
export type HistoryRun = { run: Run; workflow: Workflow }
export type HistoryFilter = 'all' | 'succeeded' | 'failed'

export function mergeRuns(pages: { workflow: Workflow; runs: Run[] }[]): HistoryRun[] {
  return pages
    .flatMap(({ workflow, runs }) => runs.map((run) => ({ run, workflow })))
    .sort((a, b) => Date.parse(b.run.startedAt) - Date.parse(a.run.startedAt))
}

export function filterRuns(runs: HistoryRun[], filter: HistoryFilter): HistoryRun[] {
  return filter === 'all' ? runs : runs.filter(({ run }) => run.status === filter)
}

// The three tiles: what happened in the last 24 hours.
export function lastDayCounts(runs: HistoryRun[], now: Date): { succeeded: number; failed: number; running: number } {
  const since = now.getTime() - 24 * 60 * 60 * 1000
  const recent = runs.filter(({ run }) => Date.parse(run.startedAt) >= since)
  const count = (status: Run['status']) => recent.filter(({ run }) => run.status === status).length
  return { succeeded: count('succeeded'), failed: count('failed'), running: count('running') }
}
