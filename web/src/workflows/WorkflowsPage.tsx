import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../api/client'
import { servicePastel } from '../components/servicePastel'
import { useDateFormat, useDocumentTitle } from './hooks'
import { LoadError, StatusBadge } from './shared'
import { loadErrorKey, setEnabled, type LoadErrorKey, type Workflow } from './workflowState'
import './workflows.css'

type ListState = { kind: 'loading' } | { kind: 'error'; error: LoadErrorKey } | { kind: 'ready'; workflows: Workflow[] }

async function fetchWorkflows(): Promise<ListState> {
  try {
    const { data, response } = await api.GET('/workflows')
    return data ? { kind: 'ready', workflows: data } : { kind: 'error', error: loadErrorKey(response.status) }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}

export function WorkflowsPage() {
  const { t } = useTranslation()
  const title = t('pages.workflows.title')
  useDocumentTitle(title)

  const [state, setState] = useState<ListState>({ kind: 'loading' })
  // Ids with an enable/disable request on the way: a second click waits for the first answer.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [announcement, setAnnouncement] = useState('')
  const [toggleError, setToggleError] = useState('')

  useEffect(() => {
    void fetchWorkflows().then(setState)
  }, [])

  function retry() {
    setState({ kind: 'loading' })
    void fetchWorkflows().then(setState)
  }

  const updateWorkflows = (update: (workflows: Workflow[]) => Workflow[]) =>
    setState((current) => (current.kind === 'ready' ? { kind: 'ready', workflows: update(current.workflows) } : current))

  async function toggle(workflow: Workflow) {
    if (pending.has(workflow.id)) return
    const enabled = !workflow.enabled
    setPending((ids) => new Set(ids).add(workflow.id))
    setToggleError('')
    setAnnouncement('')
    // Shown at once, put back if the server refuses.
    updateWorkflows((workflows) => setEnabled(workflows, workflow.id, enabled))

    let error: LoadErrorKey | null = null
    try {
      const params = { params: { path: { id: workflow.id } } }
      const { data, response } = enabled
        ? await api.POST('/workflows/{id}/enable', params)
        : await api.POST('/workflows/{id}/disable', params)
      if (data) updateWorkflows((workflows) => workflows.map((item) => (item.id === data.id ? data : item)))
      else error = loadErrorKey(response.status)
    } catch {
      error = 'network'
    }

    if (error) {
      updateWorkflows((workflows) => setEnabled(workflows, workflow.id, !enabled))
      const action = t(enabled ? 'workflows.toggle.enableFailed' : 'workflows.toggle.disableFailed', {
        name: workflow.name,
      })
      setToggleError(`${action} ${t(`workflows.errors.${error}`)}`)
    } else {
      setAnnouncement(t(enabled ? 'workflows.toggle.enabled' : 'workflows.toggle.disabled', { name: workflow.name }))
    }
    setPending((ids) => {
      const next = new Set(ids)
      next.delete(workflow.id)
      return next
    })
  }

  return (
    <section className="workflows" aria-labelledby="page-title">
      <header className="workflows__header">
        <div>
          <h1 id="page-title">{title}</h1>
          <p className="workflows__description">{t('pages.workflows.description')}</p>
        </div>
        <a className="button button--primary" href="/workflows/new">
          {t('workflows.new')}
        </a>
      </header>

      {/* Kept in the page so readers announce the text put in them. */}
      <p className="visually-hidden" role="status">
        {announcement}
      </p>
      <p className="toggle-error" role="alert">
        {toggleError}
      </p>

      {state.kind === 'loading' && <p role="status">{t('workflows.loading')}</p>}
      {state.kind === 'error' && <LoadError error={state.error} onRetry={retry} />}
      {state.kind === 'ready' &&
        (state.workflows.length === 0 ? (
          <p className="workflows__empty">{t('workflows.empty')}</p>
        ) : (
          <ul className="workflow-list">
            {state.workflows.map((workflow) => (
              <WorkflowItem
                key={workflow.id}
                workflow={workflow}
                busy={pending.has(workflow.id)}
                onToggle={() => void toggle(workflow)}
              />
            ))}
          </ul>
        ))}
    </section>
  )
}

type WorkflowItemProps = {
  workflow: Workflow
  busy: boolean
  onToggle: () => void
}

function WorkflowItem({ workflow, busy, onToggle }: WorkflowItemProps) {
  const { t } = useTranslation()
  const formatDate = useDateFormat()
  const nameId = `workflow-${workflow.id}`
  const { lastRun } = workflow

  return (
    // Blocs workflow card: the pastel of the trigger service, surface when paused.
    <li
      className={`workflow-item workflow-item--${workflow.enabled ? servicePastel(workflow.definition.trigger.service) : 'paused'}`}
      aria-labelledby={nameId}
    >
      <div className="workflow-item__main">
        <h2 id={nameId} className="workflow-item__name">
          {workflow.name}
        </h2>
        <p className="workflow-item__last-run">
          {lastRun ? (
            <>
              {t('workflows.lastRun')} <StatusBadge status={lastRun.status} />{' '}
              <time dateTime={lastRun.startedAt}>{formatDate(lastRun.startedAt)}</time>
            </>
          ) : (
            t('workflows.neverRan')
          )}
        </p>
        {lastRun?.needsReconnect && (
          <p className="workflow-item__reconnect">
            {t('workflows.needsReconnect', { service: lastRun.needsReconnect })}{' '}
            <a href="/services">{t('workflows.reconnectLink')}</a>
          </p>
        )}
      </div>
      <div className="workflow-item__actions">
        {/* aria-disabled rather than disabled: focus stays on the switch while the server answers. */}
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={workflow.enabled}
          aria-disabled={busy || undefined}
          onClick={onToggle}
        >
          <span className="switch__track" aria-hidden="true">
            <span className="switch__thumb" />
          </span>
          <span>{t('workflows.toggle.label')}</span>
          <span className="visually-hidden"> {workflow.name}</span>
        </button>
        <a href={`/runs?workflow=${encodeURIComponent(workflow.id)}`}>
          {t('workflows.historyLink')}
          <span className="visually-hidden"> {workflow.name}</span>
        </a>
      </div>
    </li>
  )
}
