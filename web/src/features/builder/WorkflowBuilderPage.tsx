import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { api } from '../../api/client'
import { apiErrorKey, load, type ApiErrorKey, type Loaded } from '../../lib/apiErrors'
import { entryName, serviceName, toCatalogue, type CatalogueService } from '../../lib/catalogue'
import { useLocalized } from '../../lib/useCatalogue'
import { useLoaded } from '../../lib/hooks'
import { Alert, Button, Loading, LoadError, PageHeader, Switch, TextField } from '../../ui'
import {
  addReaction,
  conditionId,
  definitionToDraft,
  draftProblems,
  draftToDefinition,
  emptyDraft,
  keyPathSources,
  placeServerErrors,
  removeReaction,
  setCondition,
  setTrigger,
  stepParamErrors,
  triggerId,
  triggerProblems,
  updateParams,
  type Branch,
  type Draft,
  type DraftProblem,
  type PlacedErrors,
  type WorkflowDefinition,
} from './draft'
import { FlowProgress } from './FlowProgress'
import { ReactionDialog } from './ReactionDialog'
import { BranchBlock } from './ReactionsStep'
import { SettingsStep } from './SettingsStep'
import { TriggerStep } from './TriggerStep'

type Workflow = { id: string; name: string; enabled: boolean; definition: WorkflowDefinition }
type Initial = { catalogue: CatalogueService[]; workflow: Workflow | null; connected: string[] }

export const nameMaxLength = 100

async function fetchInitial(workflowId: string | undefined): Promise<Loaded<Initial>> {
  const [about, workflow, subscriptions] = await Promise.all([
    load(() => api.GET('/about.json')),
    workflowId ? load(() => api.GET('/workflows/{id}', { params: { path: { id: workflowId } } })) : null,
    load(() => api.GET('/subscriptions')),
  ])
  if (about.kind !== 'ready') return about
  if (workflow && workflow.kind !== 'ready') return workflow
  return {
    kind: 'ready',
    value: {
      catalogue: toCatalogue(about.value),
      workflow: workflow?.value ?? null,
      // Without the list, no reaction is marked "to connect": the server still checks on save.
      connected: subscriptions.kind === 'ready' ? subscriptions.value.map((subscription) => subscription.service) : [],
    },
  }
}

// /workflows/new and /workflows/$workflowId/edit: the 3-step flow of the mockups (6 to 9).
export function WorkflowBuilderPage({ workflowId }: { workflowId?: string }) {
  const { t } = useTranslation()
  const { state, reload } = useLoaded(() => fetchInitial(workflowId), workflowId)

  if (state.kind !== 'ready') {
    return (
      <section aria-labelledby="page-title" className="mx-auto flex max-w-flow flex-col gap-6">
        <PageHeader title={t(workflowId ? 'pages.workflowEdit.title' : 'pages.workflowBuilder.title')} />
        {state.kind === 'loading' ? (
          <Loading label={t('builder.loading')} />
        ) : (
          <LoadError error={state.error} onRetry={reload} message={state.error === 'notFound' ? undefined : t('builder.loadError')} />
        )}
      </section>
    )
  }
  return <Flow key={workflowId ?? 'new'} initial={state.value} />
}

type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'error'; error: ApiErrorKey }
type FlowStep = 1 | 2 | 3

const noServerErrors: PlacedErrors = { name: [], steps: {}, general: [] }

function Flow({ initial }: { initial: Initial }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { workflow } = initial
  const catalogue = useLocalized(initial.catalogue)
  const [draft, setDraft] = useState<Draft>(() => (workflow ? definitionToDraft(workflow.name, workflow.definition) : emptyDraft))
  // Editing opens on the reactions: everything is already set.
  const [step, setStep] = useState<FlowStep>(workflow ? 3 : 1)
  // Local checks show once the user tried to go on: an empty form is not a mistake yet.
  const [checkedSettings, setCheckedSettings] = useState(false)
  const [checkedAll, setCheckedAll] = useState(false)
  const [server, setServer] = useState<PlacedErrors>(noServerErrors)
  const [save, setSave] = useState<SaveState>({ kind: 'idle' })
  const [enabled, setEnabled] = useState(true)
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())
  const [adding, setAdding] = useState<Branch | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  // Each step starts at its title, as a new page would.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.getElementById('page-title')?.focus()
  }, [step])

  const settingsProblems = checkedSettings || checkedAll ? triggerProblems(draft, catalogue) : []
  const allProblems = checkedAll ? draftProblems(draft, catalogue) : []
  const label = (kind: 'trigger' | 'reaction', service: string, name: string) =>
    t('builder.stepName', { step: entryName(catalogue, kind, service, name), service: serviceName(catalogue, service) })
  const unconnected = new Set(
    catalogue.filter((service) => service.needsSubscription && !initial.connected.includes(service.name)).map((service) => service.name),
  )

  function serverFields(stepId: string): Record<string, string[]> {
    const fields: Record<string, string[]> = {}
    for (const { field, message } of server.steps[stepId] ?? []) (fields[field ?? ''] ??= []).push(message)
    return fields
  }

  const conditionError = [
    settingsProblems.some((problem) => problem.kind === 'conditionUnset') ? t('builder.problems.conditionUnset') : '',
    ...(server.steps[conditionId] ?? []).map((error) => error.message),
  ]
    .filter(Boolean)
    .join(' ')

  function edit(update: (current: Draft) => Draft) {
    setDraft(update)
    setSave({ kind: 'idle' })
  }

  function next() {
    setCheckedSettings(true)
    if (triggerProblems(draft, catalogue).length > 0) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setStep(3)
  }

  function add(branch: Branch, service: string, reaction: string) {
    const result = addReaction(draft, branch, service, reaction)
    edit(() => result.draft)
    setOpen((ids) => new Set(ids).add(result.id))
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#step-${result.id} [aria-expanded]`)?.focus())
  }

  async function submit() {
    if (save.kind === 'saving') return
    setCheckedAll(true)
    setServer(noServerErrors)
    const built = draftToDefinition(draft, catalogue)
    if ('problems' in built) {
      // Open the reactions to fix, so their fields are in reach.
      setOpen((ids) => new Set([...ids, ...built.problems.flatMap((problem) => (problem.kind === 'params' ? [problem.stepId] : []))]))
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setSave({ kind: 'saving' })
    const body = { name: draft.name.trim(), definition: built.definition }
    try {
      const { data, error, response } = workflow
        ? await api.PATCH('/workflows/{id}', { params: { path: { id: workflow.id } }, body })
        : await api.POST('/workflows', { body: { ...body, enabled } })
      if (data) {
        await navigate({ to: '/workflows/$workflowId', params: { workflowId: data.id }, state: { savedWorkflow: data.name } })
        return
      }
      if (response.status === 400 && error && 'errors' in error) {
        const placed = placeServerErrors(built.definition, error.errors ?? [])
        setServer(placed)
        setOpen((ids) => new Set([...ids, ...Object.keys(placed.steps)]))
        setSave({ kind: 'error', error: 'refused' })
      } else setSave({ kind: 'error', error: apiErrorKey(response.status) })
    } catch {
      setSave({ kind: 'error', error: 'network' })
    }
    requestAnimationFrame(() => summaryRef.current?.focus())
  }

  const titles = { 1: t('builder.steps.trigger'), 2: t('builder.steps.settings'), 3: t(workflow ? 'pages.workflowEdit.title' : 'builder.steps.reactions') }
  const summary = summaryMessages(t, allProblems, server, label, draft)
  const settingsServerErrors = Object.keys(server.steps).some((id) => id === triggerId || id === conditionId)

  return (
    <section aria-labelledby="page-title" className="mx-auto flex max-w-flow flex-col gap-6 pt-2">
      <FlowProgress
        step={step}
        close={step === 1}
        backLabel={step === 1 ? t('builder.leave') : t('builder.back')}
        onBack={() => (step === 1 ? void navigate(workflow ? { to: '/workflows/$workflowId', params: { workflowId: workflow.id } } : { to: '/workflows' }) : setStep((step - 1) as FlowStep))}
      />
      <PageHeader title={titles[step]} />

      {step === 1 && (
        <TriggerStep
          catalogue={catalogue}
          selected={draft.trigger}
          onPick={(service, action) => {
            edit((current) => setTrigger(current, service, action))
            setStep(2)
          }}
        />
      )}

      {step === 2 && (
        <SettingsStep
          draft={draft}
          catalogue={catalogue}
          paramErrors={stepParamErrors(settingsProblems, triggerId)}
          conditionError={conditionError}
          serverErrors={serverFields(triggerId)}
          onParams={(params) => edit((current) => updateParams(current, triggerId, params))}
          onCondition={(condition) => edit((current) => setCondition(current, condition))}
          onChangeTrigger={() => setStep(1)}
          onNext={next}
        />
      )}

      {step === 3 && (
        <div className="flex flex-col gap-4">
          {(summary.length > 0 || save.kind === 'error') && (
            <Alert ref={summaryRef} title={t('builder.save.failed')}>
              {save.kind === 'error' && save.error !== 'refused' && <p>{t(`errors.${save.error}`)}</p>}
              {summary.length > 0 && (
                <ul className="list-disc pl-5">
                  {summary.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              )}
              {settingsServerErrors && (
                <Button variant="secondary" onClick={() => setStep(2)}>
                  {t('builder.save.toSettings')}
                </Button>
              )}
            </Alert>
          )}

          <TextField
            id="workflow-name"
            label={t('builder.name')}
            value={draft.name}
            maxLength={nameMaxLength}
            required
            fieldClassName="max-w-none"
            error={
              [allProblems.some((problem) => problem.kind === 'noName') ? t('builder.problems.noName') : '', ...server.name].filter(Boolean).join(' ') ||
              undefined
            }
            onChange={(event) => edit((current) => ({ ...current, name: event.target.value }))}
          />

          {(draft.condition ? (['then', 'else'] as const) : (['then'] as const)).map((branch) => (
            <BranchBlock
              key={branch}
              branch={branch}
              title={t(branch === 'then' ? 'builder.reactions.then' : 'builder.reactions.otherwise')}
              hint={branch === 'else' ? t('builder.reactions.otherwiseHint') : undefined}
              error={branch === 'then' && allProblems.some((problem) => problem.kind === 'noReaction') ? t('builder.problems.noReaction') : undefined}
              steps={draft[branch]}
              open={open}
              onToggle={(id) =>
                setOpen((ids) => {
                  const nextIds = new Set(ids)
                  if (!nextIds.delete(id)) nextIds.add(id)
                  return nextIds
                })
              }
              onAdd={setAdding}
              catalogue={catalogue}
              paramErrors={(id) => stepParamErrors(allProblems, id)}
              serverErrors={serverFields}
              sources={(id) => keyPathSources(draft, catalogue, id, label)}
              onParams={(id, params) => edit((current) => updateParams(current, id, params))}
              onRemove={(id) => edit((current) => removeReaction(current, id))}
            />
          ))}

          {!workflow && (
            <Switch checked={enabled} onChange={() => setEnabled((value) => !value)}>
              {t('builder.enableAfterSave')}
            </Switch>
          )}
          <Button className="w-full" busy={save.kind === 'saving'} onClick={() => void submit()}>
            {t(save.kind === 'saving' ? 'builder.save.saving' : workflow ? 'builder.save.update' : 'builder.save.create')}
          </Button>
        </div>
      )}

      {adding && (
        <ReactionDialog
          catalogue={catalogue}
          unconnected={unconnected}
          onPick={(service, reaction) => add(adding, service, reaction)}
          onClose={() => setAdding(null)}
        />
      )}
    </section>
  )
}

// Everything to fix, in the order of the flow, for the summary above the form.
function summaryMessages(
  t: ReturnType<typeof useTranslation>['t'],
  problems: DraftProblem[],
  server: PlacedErrors,
  label: (kind: 'trigger' | 'reaction', service: string, name: string) => string,
  draft: Draft,
): string[] {
  const stepName = (id: string) => {
    if (id === triggerId && draft.trigger) return label('trigger', draft.trigger.service, draft.trigger.action)
    if (id === conditionId) return t('builder.condition.title')
    const step = [...draft.then, ...draft.else].find((candidate) => candidate.id === id)
    return step ? label('reaction', step.service, step.reaction) : id
  }
  const local = problems.map((problem) =>
    problem.kind === 'params' || problem.kind === 'unknownStep'
      ? t(`builder.problems.${problem.kind}`, { step: stepName(problem.stepId) })
      : t(`builder.problems.${problem.kind}`),
  )
  const remote = [
    ...server.general,
    ...Object.entries(server.steps).flatMap(([id, errors]) => errors.map((error) => `${stepName(id)}: ${error.message}`)),
  ]
  return [...new Set([...local, ...remote])]
}
