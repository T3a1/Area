import { useTranslation } from 'react-i18next'
import { entryName, findEntry, serviceName, type CatalogueService } from '../../lib/catalogue'
import { serviceMark } from '../../lib/serviceMark'
import { servicePastel } from '../../lib/servicePastel'
import { Button, cx } from '../../ui'
import { Icon } from '../../ui/Icon'
import { Mark } from '../../ui/Mark'
import type { Branch, DraftStep, ParamValues } from './draft'
import type { KeyPathSource } from './keyPaths'
import { ParamsForm } from './ParamsForm'
import type { ParamError } from './params'
import { paramSummary } from './stepText'

export type StepForms = {
  catalogue: CatalogueService[]
  paramErrors: (stepId: string) => Record<string, ParamError>
  serverErrors: (stepId: string) => Record<string, string[]>
  sources: (stepId: string) => KeyPathSource[]
  onParams: (stepId: string, params: ParamValues) => void
  onRemove: (stepId: string) => void
}

type BranchBlockProps = StepForms & {
  branch: Branch
  title: string
  hint?: string
  steps: DraftStep[]
  // The step whose settings are open: a new reaction opens on its form.
  open: ReadonlySet<string>
  onToggle: (stepId: string) => void
  onAdd: (branch: Branch) => void
  error?: string
}

// "Then" or "Otherwise" in step 3 (mockup 8): its reactions, each with its settings, and "Add a reaction".
export function BranchBlock(props: BranchBlockProps) {
  const { branch, title, hint, steps, open, onToggle, onAdd, error } = props
  const { t } = useTranslation()
  const titleId = `branch-${branch}`
  return (
    <section aria-labelledby={titleId} className={cx('flex flex-col gap-2.5 rounded-5xl px-7 py-6', branch === 'then' ? 'bg-mint' : 'bg-blue')}>
      <h2 id={titleId} className="text-[34px] leading-9 font-extrabold">
        {title}
      </h2>
      {hint && <p className="type-body-s text-secondary">{hint}</p>}
      {error && <p className="type-body-s font-bold text-danger">{error}</p>}
      {steps.length > 0 && (
        <ol className="flex flex-col gap-2.5 pt-2">
          {steps.map((step) => (
            <ReactionRow key={step.id} {...props} step={step} expanded={open.has(step.id)} onToggle={() => onToggle(step.id)} />
          ))}
        </ol>
      )}
      <Button className="w-full mt-1" onClick={() => onAdd(branch)}>
        <Icon name="plus" />
        {t('builder.reactions.add')}
        <span className="sr-only"> {title}</span>
      </Button>
    </section>
  )
}

type ReactionRowProps = StepForms & { step: DraftStep; expanded: boolean; onToggle: () => void }

function ReactionRow({ step, expanded, onToggle, catalogue, paramErrors, serverErrors, sources, onParams, onRemove }: ReactionRowProps) {
  const { t } = useTranslation()
  const entry = findEntry(catalogue, 'reaction', step.service, step.reaction)
  const service = serviceName(catalogue, step.service)
  const title = t('builder.stepName', { step: entryName(catalogue, 'reaction', step.service, step.reaction), service })
  const errors = paramErrors(step.id)
  const server = serverErrors(step.id)
  const errorCount = Object.keys(errors).length + Object.values(server).flat().length
  const formId = `step-${step.id}-settings`

  return (
    <li id={`step-${step.id}`} className={cx('rounded-xl bg-paper', errorCount > 0 && 'outline-2 outline-danger')}>
      <div className="flex items-center gap-3.5 px-4 py-3.5">
        <Mark letters={serviceMark(step.service, service)} background={servicePastel(step.service)} />
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={formId}
          onClick={onToggle}
          className="flex-1 min-w-0 rounded-s text-left cursor-pointer"
        >
          <span className="block text-lg leading-6 font-extrabold break-words">{title}</span>
          <span className="block type-body-s text-secondary truncate">
            {errorCount > 0 ? <span className="font-bold text-danger">{t('builder.reactions.errors', { count: errorCount })}</span> : paramSummary(step.params) || t('builder.reactions.settings')}
          </span>
        </button>
        <button type="button" onClick={() => onRemove(step.id)} className="flex size-11 flex-none items-center justify-center rounded-full cursor-pointer hover:bg-surface">
          <Icon name="close" />
          <span className="sr-only">{t('builder.reactions.remove', { name: title })}</span>
        </button>
      </div>
      <div id={formId} hidden={!expanded} className="border-t-2 border-surface px-4 py-4">
        {(server[''] ?? []).map((message) => (
          <p key={message} className="mb-3 type-body-s font-semibold text-danger">
            {message}
          </p>
        ))}
        {entry ? (
          <ParamsForm
            stepId={step.id}
            schema={entry.params}
            values={step.params}
            errors={errors}
            serverErrors={server}
            sources={sources(step.id)}
            onChange={(params) => onParams(step.id, params)}
          />
        ) : (
          <p className="text-danger">{t('builder.problems.unknownStep', { step: title })}</p>
        )}
      </div>
    </li>
  )
}
