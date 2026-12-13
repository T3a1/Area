import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import type { RunDto } from '../api/pending'
import { useDateFormat, useDocumentTitle } from './hooks'
import { LoadError, StatusBadge } from './shared'
import {
  hasMoreRuns,
  loadErrorKey,
  runsPageSize,
  stepLabel,
  workflowIdFromSearch,
  type LoadErrorKey,
  type Workflow,
} from './workflowState'
import './workflows.css'

export function RunsPage() {
  const workflowId = workflowIdFromSearch(window.location.search)
  return workflowId ? <RunHistory workflowId={workflowId} /> : <WorkflowPicker />
}

type Loaded<T> = { kind: 'loading' } | { kind: 'error'; error: LoadErrorKey } | { kind: 'ready'; value: T }

type History = { workflow: Workflow; runs: RunDto[]; more: boolean }

async function fetchRuns(workflowId: string, before?: string) {
  const { data, response } = await api.GET('/workflows/{id}/runs', {
    params: { path: { id: workflowId }, query: { limit: runsPageSize, before } },
  })
  return data ? { runs: data } : { error: loadErrorKey(response.status) }
}

async function fetchHistory(workflowId: string): Promise<Loaded<History>> {
  try {
    const [workflow, runs] = await Promise.all([
      api.GET('/workflows/{id}', { params: { path: { id: workflowId } } }),
      fetchRuns(workflowId),
    ])
    if (!workflow.data) return { kind: 'error', error: loadErrorKey(workflow.response.status) }
    if (!runs.runs) return { kind: 'error', error: runs.error }
    return { kind: 'ready', value: { workflow: workflow.data, runs: runs.runs, more: hasMoreRuns(runs.runs.length) } }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}

function RunHistory({ workflowId }: { workflowId: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<Loaded<History>>({ kind: 'loading' })
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<LoadErrorKey | null>(null)
  // After "Load more", focus moves to the first new run so keyboard users carry on from there.
  const focusRun = useRef<string | null>(null)

  const title =
    state.kind === 'ready' ? t('runs.titleFor', { name: state.value.workflow.name }) : t('pages.runs.title')
  useDocumentTitle(title)

  useEffect(() => {
    void fetchHistory(workflowId).then(setState)
  }, [workflowId])

  function retry() {
    setState({ kind: 'loading' })
    void fetchHistory(workflowId).then(setState)
  }

  useEffect(() => {
    if (!focusRun.current) return
    document.getElementById(`run-${focusRun.current}`)?.focus()
    focusRun.current = null
  })

  async function loadMore() {
    if (state.kind !== 'ready' || loadingMore) return
    const last = state.value.runs.at(-1)
    setLoadingMore(true)
    setMoreError(null)
    try {
      const page = await fetchRuns(workflowId, last?.id)
      if (page.runs) {
        focusRun.current = page.runs[0]?.id ?? null
        const runs = page.runs
        setState((current) =>
          current.kind === 'ready'
            ? {
                kind: 'ready',
                value: { ...current.value, runs: [...current.value.runs, ...runs], more: hasMoreRuns(runs.length) },
              }
            : current,
        )
      } else setMoreError(page.error)
    } catch {
      setMoreError('network')
    }
    setLoadingMore(false)
  }

  return (
    <section className="runs" aria-labelledby="page-title">
      <header>
        <h1 id="page-title">{title}</h1>
        <p className="workflows__description">{t('pages.runs.description')}</p>
        <p>
          <a href="/workflows">{t('runs.backToWorkflows')}</a>
        </p>
      </header>

      {state.kind === 'loading' && <p role="status">{t('runs.loading')}</p>}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={retry} />}
      {state.kind === 'ready' &&
        (state.value.runs.length === 0 ? (
          <p className="workflows__empty">{t('runs.empty')}</p>
        ) : (
          <>
            <ol className="run-list">
              {state.value.runs.map((run) => (
                <RunItem key={run.id} run={run} workflow={state.value.workflow} />
              ))}
            </ol>
            {moreError && <LoadError error={moreError} />}
            {state.value.more && (
              <button
                type="button"
                className="button button--secondary"
                aria-disabled={loadingMore || undefined}
                onClick={() => void loadMore()}
              >
                {loadingMore ? t('runs.loadingMore') : t('runs.loadMore')}
              </button>
            )}
          </>
        ))}
    </section>
  )
}

function RunItem({ run, workflow }: { run: RunDto; workflow: Workflow }) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()

  return (
    <li className={`run-item run-item--${run.status}`}>
      {/* A native disclosure: Enter or Space opens the step details, no script needed. */}
      <details>
        <summary id={`run-${run.id}`}>
          <StatusBadge status={run.status} />{' '}
          <time dateTime={run.startedAt}>{formatDate(run.startedAt)}</time>
          {run.branch && <span className="run-item__branch"> · {t(`runs.branch.${run.branch}`)}</span>}
        </summary>
        <div className="run-item__details">
          <p>
            {run.finishedAt ? (
              <>
                {t('runs.finishedAt')} <time dateTime={run.finishedAt}>{formatDate(run.finishedAt)}</time>
              </>
            ) : (
              t('runs.stillRunning')
            )}
          </p>
          {run.error && (
            <p className="run-item__error">
              {t('runs.error')} <code>{run.error}</code>
            </p>
          )}
          {run.steps.length === 0 ? (
            <p>{t('runs.noSteps')}</p>
          ) : (
            <>
              <h2 className="run-item__steps-title">{t('runs.steps')}</h2>
              <ol className="step-list">
                {run.steps.map((step) => {
                  const label = stepLabel(workflow, step.id)
                  return (
                    <li key={step.id} className="step-item">
                      <span className="step-item__name">
                        {label ? t('runs.stepLabel', label) : t('runs.removedStep', { id: step.id })}
                      </span>{' '}
                      <StatusBadge status={step.status} />
                      {step.error && (
                        <p className="run-item__error">
                          {t('runs.error')} <code>{step.error}</code>
                        </p>
                      )}
                    </li>
                  )
                })}
              </ol>
            </>
          )}
        </div>
      </details>
    </li>
  )
}

async function fetchWorkflowList(): Promise<Loaded<Workflow[]>> {
  try {
    const { data, response } = await api.GET('/workflows')
    return data ? { kind: 'ready', value: data } : { kind: 'error', error: loadErrorKey(response.status) }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}

// `/runs` without a workflow: the history is per workflow, so the user picks one first.
function WorkflowPicker() {
  const { t } = useTranslation()
  const title = t('pages.runs.title')
  useDocumentTitle(title)
  const [state, setState] = useState<Loaded<Workflow[]>>({ kind: 'loading' })

  useEffect(() => {
    void fetchWorkflowList().then(setState)
  }, [])

  function retry() {
    setState({ kind: 'loading' })
    void fetchWorkflowList().then(setState)
  }

  return (
    <section className="runs" aria-labelledby="page-title">
      <h1 id="page-title">{title}</h1>
      <p className="workflows__description">{t('pages.runs.description')}</p>
      {state.kind === 'loading' && <p role="status">{t('workflows.loading')}</p>}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={retry} />}
      {state.kind === 'ready' &&
        (state.value.length === 0 ? (
          <p className="workflows__empty">{t('workflows.empty')}</p>
        ) : (
          <>
            <h2>{t('runs.pickWorkflow')}</h2>
            <ul className="picker-list">
              {state.value.map((workflow) => (
                <li key={workflow.id}>
                  <a href={`/runs?workflow=${encodeURIComponent(workflow.id)}`}>{workflow.name}</a>
                </li>
              ))}
            </ul>
          </>
        ))}
    </section>
  )
}
