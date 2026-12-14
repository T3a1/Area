import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../api/client'
import { load, type Loaded } from '../../lib/apiErrors'
import { useLoaded, useRelativeTime } from '../../lib/hooks'
import { useCatalogue } from '../../lib/useCatalogue'
import { cx, Loading, LoadError, PageHeader } from '../../ui'
import { filterRuns, lastDayCounts, mergeRuns, type HistoryFilter, type HistoryRun } from './historyState'
import { fetchRuns } from './runsApi'
import { RunRow } from './RunRow'

// The server lists runs per workflow: the page asks each workflow for its latest page of runs.
async function fetchHistory(): Promise<Loaded<HistoryRun[]>> {
  const workflows = await load(() => api.GET('/workflows'))
  if (workflows.kind !== 'ready') return workflows
  const pages = await Promise.all(workflows.value.map(async (workflow) => ({ workflow, page: await fetchRuns(workflow.id) })))
  const failed = pages.find(({ page }) => page.kind === 'error')
  if (failed?.page.kind === 'error') return { kind: 'error', error: failed.page.error }
  return {
    kind: 'ready',
    value: mergeRuns(pages.map(({ workflow, page }) => ({ workflow, runs: page.kind === 'ready' ? page.value.runs : [] }))),
  }
}

const filters: HistoryFilter[] = ['all', 'succeeded', 'failed']
const tiles = [
  { key: 'succeeded', tone: 'bg-mint' },
  { key: 'failed', tone: 'bg-pink' },
  { key: 'running', tone: 'bg-yellow' },
] as const

// /runs (mockup 12): the last day in three numbers, then every run, filtered by outcome.
export function RunsPage() {
  const { t } = useTranslation()
  const when = useRelativeTime()
  const { state, reload } = useLoaded(fetchHistory)
  const { catalogue } = useCatalogue()
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [now] = useState(() => new Date())
  const runs = state.kind === 'ready' ? state.value : []
  const counts = lastDayCounts(runs, now)
  const shown = filterRuns(runs, filter)

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="[&>header]:mb-0">
          <p className="type-overline text-muted">{t('runs.lastDay')}</p>
          <PageHeader title={t('pages.runs.title')} />
        </div>
        <div role="group" aria-label={t('runs.filter')} className="flex flex-wrap gap-2.5">
          {filters.map((candidate) => (
            <button
              key={candidate}
              type="button"
              aria-pressed={filter === candidate}
              onClick={() => setFilter(candidate)}
              className="min-h-10 px-5 rounded-2xl bg-surface text-sm font-bold cursor-pointer hover:bg-line aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {t(`runs.filters.${candidate}`)}
            </button>
          ))}
        </div>
      </div>

      {state.kind === 'loading' && <Loading label={t('runs.loading')} />}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={reload} />}
      {state.kind === 'ready' && (
        <>
          <ul aria-label={t('runs.lastDay')} className="grid gap-4 sm:grid-cols-3">
            {tiles.map((tile) => (
              <li key={tile.key} className={cx('rounded-xl px-5.5 py-4.5', tile.tone)}>
                <span className="block text-[34px] leading-10 font-extrabold">{counts[tile.key]}</span>
                <span className="text-[15px] text-secondary">{t(`runs.counts.${tile.key}`)}</span>
              </li>
            ))}
          </ul>
          {shown.length === 0 ? (
            <p className="text-muted">{t(runs.length === 0 ? 'runs.none' : 'runs.noneForFilter')}</p>
          ) : (
            <ol aria-label={t('runs.list')} className="border-t border-line-soft">
              {shown.map(({ run, workflow }) => (
                <RunRow
                  key={run.id}
                  run={run}
                  catalogue={catalogue}
                  when={when(run.startedAt)}
                  title={workflow.name}
                  subtitle={run.error ?? t('runs.stepCount', { count: run.steps.length })}
                />
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  )
}
