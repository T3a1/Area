import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { api } from '../../api/client'
import { apiErrorKey, load } from '../../lib/apiErrors'
import { entryName, findEntry, serviceName, type CatalogueService } from '../../lib/catalogue'
import { useLoaded, useRelativeTime } from '../../lib/hooks'
import { serviceMark } from '../../lib/serviceMark'
import { useCatalogue } from '../../lib/useCatalogue'
import { Alert, Button, buttonClass, cx, LiveRegion, Loading, LoadError, PageHeader, Switch } from '../../ui'
import { Icon } from '../../ui/Icon'
import { Mark } from '../../ui/Mark'
import { readComparison } from '../builder/draft'
import { outputKeyPaths, placeholderLabel } from '../builder/keyPaths'
import { describeComparison, lowerFirst, paramSummary } from '../builder/stepText'
import { RunHistory } from './RunHistory'
import { useToggleWorkflow } from './useToggleWorkflow'
import type { Workflow } from './workflowState'

// /workflows/$workflowId (mockup 5): If, Then, Otherwise, the latest runs, edit and delete.
export function WorkflowDetailPage({ workflowId }: { workflowId: string }) {
  const { t } = useTranslation()
  const { state, reload, setValue } = useLoaded(
    () => load(() => api.GET('/workflows/{id}', { params: { path: { id: workflowId } } })),
    workflowId,
  )
  const { catalogue } = useCatalogue()

  if (state.kind !== 'ready') {
    return (
      <section aria-labelledby="page-title" className="flex flex-col gap-6">
        <PageHeader title={t('pages.workflowDetail.title')} />
        {state.kind === 'loading' ? <Loading label={t('workflows.loadingOne')} /> : <LoadError error={state.error} onRetry={reload} />}
      </section>
    )
  }
  return <Detail workflow={state.value} catalogue={catalogue} onChange={(update) => setValue(update)} />
}

type DetailProps = { workflow: Workflow; catalogue: CatalogueService[]; onChange: (update: (workflow: Workflow) => Workflow) => void }

function Detail({ workflow, catalogue, onChange }: DetailProps) {
  const { t } = useTranslation()
  const when = useRelativeTime()
  const { toggle, pending, announcement, error } = useToggleWorkflow((_, update) => onChange(update))
  // Set by the flow after a save, which opens this page.
  const saved = useLocation({ select: (location) => location.state.savedWorkflow })
  const { definition, lastRun } = workflow
  const triggerEntry = findEntry(catalogue, 'trigger', definition.trigger.service, definition.trigger.action)
  const triggerPaths = triggerEntry ? outputKeyPaths(triggerEntry.output, 'trigger') : []
  const condition = definition.condition ? readComparison(definition.condition) : null
  const elseSteps = definition.else ?? []

  const status = [
    t(workflow.enabled ? 'workflows.on' : 'workflows.paused'),
    lastRun ? t('workflows.lastRunAt', { when: when(lastRun.startedAt) }) : t('workflows.neverRan'),
  ].join(' · ')

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Link
          to="/workflows"
          className="flex size-12 flex-none items-center justify-center rounded-full bg-surface text-ink hover:bg-line hover:text-ink"
        >
          <Icon name="back" />
          <span className="sr-only">{t('workflows.backToList')}</span>
        </Link>
        <div className="flex-1 min-w-0 [&>header]:mb-0">
          <PageHeader title={workflow.name} description={status} />
        </div>
        <Link to="/workflows/$workflowId/edit" params={{ workflowId: workflow.id }} className={buttonClass('soft')}>
          {t('workflows.edit')}
        </Link>
        <Switch checked={workflow.enabled} busy={pending.has(workflow.id)} onChange={() => void toggle(workflow)} hideLabel big>
          {t('workflows.toggle.label', { name: workflow.name })}
        </Switch>
      </div>

      <LiveRegion message={announcement} />
      {saved && <Alert tone="success">{t('builder.save.saved', { name: workflow.name })}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="relative grid gap-4 md:grid-cols-2">
        <Block tone="bg-violet" title={t('workflows.detail.if')}>
          <Step
            service={definition.trigger.service}
            catalogue={catalogue}
            title={t('workflows.detail.stepTitle', {
              step: entryName(catalogue, 'trigger', definition.trigger.service, definition.trigger.action),
              service: serviceName(catalogue, definition.trigger.service),
            })}
            params={definition.trigger.params}
          />
          {condition && (
            <p className="mt-4 inline-flex rounded-m bg-glass px-3.5 py-2 text-sm font-semibold">
              {t('workflows.detail.onlyIf', {
                condition: lowerFirst(describeComparison(t, condition, (left) => placeholderLabel(triggerPaths, left))),
              })}
            </p>
          )}
        </Block>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 z-10 hidden size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-6 border-paper bg-yellow md:flex"
        >
          <Icon name="arrow" />
        </span>
        <div className="flex flex-col gap-4">
          <Block tone="bg-mint" title={t('workflows.detail.then')}>
            <Steps steps={definition.then} catalogue={catalogue} />
          </Block>
          {condition && elseSteps.length > 0 && (
            <Block tone="bg-blue" title={t('workflows.detail.otherwise')}>
              <Steps steps={elseSteps} catalogue={catalogue} />
            </Block>
          )}
        </div>
      </div>

      <section aria-labelledby="runs-title" className="flex flex-col gap-3 pt-4">
        <h2 id="runs-title" className="type-overline text-muted">
          {t('workflows.detail.runs')}
        </h2>
        <RunHistory workflow={workflow} catalogue={catalogue} />
      </section>

      <DeleteWorkflow workflow={workflow} />
    </section>
  )
}

function Block({ tone, title, children }: { tone: string; title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cx('rounded-5xl px-7 py-6', tone)}>
      <h2 id={id} className="mb-4 text-[34px] leading-9 font-extrabold">
        {title}
      </h2>
      {children}
    </section>
  )
}

type StepView = { id: string; service: string; reaction: string; params: Record<string, unknown> }

function Steps({ steps, catalogue }: { steps: StepView[]; catalogue: CatalogueService[] }) {
  const { t } = useTranslation()
  return (
    <ol className="flex flex-col gap-4.5">
      {steps.map((step) => (
        <li key={step.id}>
          <Step
            service={step.service}
            catalogue={catalogue}
            title={t('workflows.detail.stepTitle', {
              step: entryName(catalogue, 'reaction', step.service, step.reaction),
              service: serviceName(catalogue, step.service),
            })}
            params={step.params}
          />
        </li>
      ))}
    </ol>
  )
}

type StepProps = { service: string; catalogue: CatalogueService[]; title: string; params: Record<string, unknown> }

function Step({ service, catalogue, title, params }: StepProps) {
  const summary = paramSummary(params)
  return (
    <div className="flex items-center gap-3.5">
      <Mark letters={serviceMark(service, serviceName(catalogue, service))} solid />
      <div className="min-w-0">
        <p className="text-lg leading-[23px] font-extrabold break-words">{title}</p>
        {summary && <p className="type-body-s text-secondary break-all">{summary}</p>}
      </div>
    </div>
  )
}

// "Delete this workflow", then a confirmation in place: Enter on the first button confirms.
function DeleteWorkflow({ workflow }: { workflow: Workflow }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  async function remove() {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      const { response } = await api.DELETE('/workflows/{id}', { params: { path: { id: workflow.id } } })
      if (response.ok || response.status === 404) {
        await navigate({ to: '/workflows' })
        return
      }
      setError(t(`errors.${apiErrorKey(response.status)}`))
    } catch {
      setError(t('errors.network'))
    }
    setDeleting(false)
  }

  if (!confirming) {
    return (
      <Button variant="ghost" className="self-center text-danger underline hover:text-danger" onClick={() => setConfirming(true)}>
        {t('workflows.delete.button')}
      </Button>
    )
  }
  return (
    <Alert tone="danger" live={false} title={t('workflows.delete.question', { name: workflow.name })} className="self-center">
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button ref={confirmRef} busy={deleting} onClick={() => void remove()}>
          {t('workflows.delete.yes')}
        </Button>
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </Alert>
  )
}
