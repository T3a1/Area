import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { api } from '../../api/client'
import { load } from '../../lib/apiErrors'
import { serviceName, type CatalogueService } from '../../lib/catalogue'
import { useLoaded, useRelativeTime } from '../../lib/hooks'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { Alert, ButtonLink, cardClass, cx, LiveRegion, Loading, LoadError, PageHeader, Switch } from '../../ui'
import { Banner, bannerActionClass } from '../../ui/Banner'
import { Icon } from '../../ui/Icon'
import { Mark } from '../../ui/Mark'
import { useCatalogue } from '../../lib/useCatalogue'
import { useToggleWorkflow } from './useToggleWorkflow'
import { needingReconnect, workflowRoute, workflowStats, type Workflow } from './workflowState'

// Mockups 4, 14 and 15: the workflows as pastel cards, what needs fixing first, the empty and error states.
export function WorkflowsPage() {
  const { t } = useTranslation()
  const { state, reload, setValue } = useLoaded(() => load(() => api.GET('/workflows')))
  const { catalogue } = useCatalogue()
  const { toggle, pending, announcement, error } = useToggleWorkflow((id, update) =>
    setValue((workflows) => workflows.map((workflow) => (workflow.id === id ? update(workflow) : workflow))),
  )
  const workflows = state.kind === 'ready' ? state.value : []
  const stats = workflowStats(workflows)

  return (
    <section aria-labelledby="page-title" className="flex flex-col gap-6">
      <PageHeader
        title={t('pages.workflows.title')}
        description={workflows.length > 0 ? t('workflows.stats', stats) : undefined}
        actions={
          workflows.length > 0 && (
            <ButtonLink to="/workflows/new">
              <Icon name="plus" />
              {t('workflows.new')}
            </ButtonLink>
          )
        }
      />

      <LiveRegion message={announcement} />
      {error && <Alert>{error}</Alert>}
      {needingReconnect(workflows).map(({ workflow, service }) => (
        <Banner
          key={workflow.id}
          live={false}
          action={
            <Link to="/services/$service" params={{ service }} className={bannerActionClass}>
              {t('workflows.fix')}
              <span className="sr-only"> {workflow.name}</span>
            </Link>
          }
        >
          {t('workflows.needsReconnect', { name: workflow.name, service: serviceName(catalogue, service) })}
        </Banner>
      ))}

      {state.kind === 'loading' && <Loading label={t('workflows.loading')} />}
      {state.kind === 'error' && (
        <>
          <LoadError error={state.error} onRetry={reload} />
          <div aria-hidden="true" className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(256px,1fr))]">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="min-h-49 rounded-4xl bg-surface opacity-60" />
            ))}
          </div>
        </>
      )}
      {state.kind === 'ready' &&
        (workflows.length === 0 ? (
          <EmptyWorkflows />
        ) : (
          <ul className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(256px,1fr))]">
            {workflows.map((workflow) => (
              <WorkflowCard
                key={workflow.id}
                workflow={workflow}
                catalogue={catalogue}
                busy={pending.has(workflow.id)}
                onToggle={() => void toggle(workflow)}
              />
            ))}
            <li>
              <Link
                to="/workflows/new"
                className="flex h-full min-h-49 flex-col items-center justify-center gap-2 rounded-4xl border-3 border-dashed border-ink text-lg font-extrabold no-underline text-ink hover:bg-surface hover:text-ink"
              >
                <Icon name="plus" className="size-8" />
                {t('workflows.new')}
              </Link>
            </li>
          </ul>
        ))}
    </section>
  )
}

// Mockup 14: no workflow yet, and the two ways to start.
function EmptyWorkflows() {
  const { t } = useTranslation()
  return (
    <div className="grid items-center gap-10 py-10 md:grid-cols-2">
      <div className="flex flex-col items-start gap-4">
        <h2 className="text-[40px] leading-[46px] font-extrabold tracking-[-1px]">{t('workflows.empty.title')}</h2>
        <p className="max-w-[460px] text-lg text-secondary">{t('workflows.empty.body')}</p>
        <div className="flex flex-wrap gap-3 pt-4">
          <ButtonLink to="/workflows/new">{t('workflows.empty.create')}</ButtonLink>
          <ButtonLink to="/services" variant="secondary">
            {t('workflows.empty.connect')}
          </ButtonLink>
        </div>
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-4">
        <span className="h-37 rounded-4xl bg-violet" />
        <span className="h-37 rounded-full bg-yellow" />
        <span className="h-37 rounded-t-full rounded-b-4xl bg-mint" />
        <span className="flex h-37 items-center justify-center rounded-4xl border-3 border-dashed border-ink">
          <Icon name="plus" className="size-9" />
        </span>
      </div>
    </div>
  )
}

type WorkflowCardProps = { workflow: Workflow; catalogue: CatalogueService[]; busy: boolean; onToggle: () => void }

// Blocs workflow card: the pastel of the trigger service, surface when paused.
function WorkflowCard({ workflow, catalogue, busy, onToggle }: WorkflowCardProps) {
  const { t } = useTranslation()
  const when = useRelativeTime()
  const nameId = `workflow-${workflow.id}`
  const { lastRun } = workflow
  const route = workflowRoute(workflow)
  const from = serviceName(catalogue, route.from)
  const tone = workflow.enabled ? servicePastel(route.from) : 'surface'

  const footer = !workflow.enabled
    ? t('workflows.paused')
    : !lastRun
      ? t('workflows.neverRan')
      : lastRun.status === 'failed'
        ? t('workflows.failedAt', { when: when(lastRun.startedAt) })
        : when(lastRun.startedAt)

  return (
    <li aria-labelledby={nameId} className={cardClass(tone, 'relative flex min-h-49 flex-col p-4.5')}>
      <div className="flex items-center justify-between">
        <Mark letters={serviceMark(route.from, from)} />
        <Switch checked={workflow.enabled} busy={busy} onChange={onToggle} hideLabel>
          {t('workflows.toggle.label', { name: workflow.name })}
        </Switch>
      </div>
      <h2 id={nameId} className="mt-auto pt-6 text-lg leading-[22px] font-extrabold">
        <Link to="/workflows/$workflowId" params={{ workflowId: workflow.id }} className="no-underline hover:underline">
          {workflow.name}
        </Link>
      </h2>
      <p className="mt-1 text-[15px] text-secondary">
        {route.to ? t('workflows.route', { from, to: serviceName(catalogue, route.to) }) : from}
        {route.more > 0 && ` + ${route.more}`}
      </p>
      <p className={cx('mt-3.5 text-[15px] text-secondary', lastRun?.status === 'failed' && workflow.enabled && 'font-bold text-danger')}>
        {footer}
      </p>
    </li>
  )
}
