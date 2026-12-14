import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ApiErrorKey } from '../../lib/apiErrors'
import type { CatalogueService } from '../../lib/catalogue'
import { useLoaded, useRelativeTime } from '../../lib/hooks'
import { Button, Loading, LoadError } from '../../ui'
import { RunRow } from './RunRow'
import { fetchRuns } from './runsApi'
import type { Workflow } from './workflowState'

// The runs of one workflow, newest first, with "Load older runs" (GET /workflows/{id}/runs).
export function RunHistory({ workflow, catalogue }: { workflow: Workflow; catalogue: CatalogueService[] }) {
  const { t } = useTranslation()
  const when = useRelativeTime()
  const { state, reload, setValue } = useLoaded(() => fetchRuns(workflow.id), workflow.id)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<ApiErrorKey | null>(null)
  // After "Load more", focus moves to the first new run so keyboard users carry on from there.
  const focusRun = useRef<string | null>(null)

  useEffect(() => {
    if (!focusRun.current) return
    document.getElementById(`run-${focusRun.current}`)?.focus()
    focusRun.current = null
  })

  async function loadMore() {
    if (state.kind !== 'ready' || !state.value.nextBefore || loadingMore) return
    setLoadingMore(true)
    setMoreError(null)
    const page = await fetchRuns(workflow.id, state.value.nextBefore)
    if (page.kind === 'ready') {
      focusRun.current = page.value.runs[0]?.id ?? null
      setValue((current) => ({ runs: [...current.runs, ...page.value.runs], nextBefore: page.value.nextBefore }))
    } else if (page.kind === 'error') setMoreError(page.error)
    setLoadingMore(false)
  }

  if (state.kind === 'loading') return <Loading label={t('runs.loading')} />
  if (state.kind === 'error') return <LoadError error={state.error} onRetry={reload} />
  if (state.value.runs.length === 0) return <p className="text-muted">{t('runs.empty')}</p>

  return (
    <div className="flex flex-col gap-4">
      <ol className="border-t border-line-soft">
        {state.value.runs.map((run) => (
          <RunRow
            key={run.id}
            run={run}
            catalogue={catalogue}
            when={when(run.startedAt)}
            title={run.branch === 'else' ? t('runs.titleElse') : t('runs.title')}
            subtitle={run.error ?? t('runs.stepCount', { count: run.steps.length })}
          />
        ))}
      </ol>
      {moreError && <LoadError error={moreError} />}
      {state.value.nextBefore && (
        <Button variant="secondary" className="self-start" busy={loadingMore} onClick={() => void loadMore()}>
          {loadingMore ? t('runs.loadingMore') : t('runs.loadMore')}
        </Button>
      )}
    </div>
  )
}
