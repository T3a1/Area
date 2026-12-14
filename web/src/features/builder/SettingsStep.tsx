import { useTranslation } from 'react-i18next'
import { findEntry, entryName, serviceName, type CatalogueService } from '../../lib/catalogue'
import { serviceMark } from '../../lib/serviceMark'
import { Button, controlClass, FieldShell } from '../../ui'
import { Mark } from '../../ui/Mark'
import { emptyComparison, operators, triggerId, type Comparison, type Draft, type ParamValues } from './draft'
import { outputKeyPaths, placeholder, placeholderLabel } from './keyPaths'
import { ParamsForm } from './ParamsForm'
import type { ParamError } from './params'
import { describeComparison, keyPathExample, lowerFirst } from './stepText'

type SettingsStepProps = {
  draft: Draft
  catalogue: CatalogueService[]
  paramErrors: Record<string, ParamError>
  conditionError: string
  // Server messages for the trigger, by param ('' for the step as a whole).
  serverErrors: Record<string, string[]>
  onParams: (params: ParamValues) => void
  onCondition: (condition: Comparison | null) => void
  onChangeTrigger: () => void
  onNext: () => void
}

// Step 2 (mockup 7): the trigger's settings, and an optional "Only if…" condition.
export function SettingsStep(props: SettingsStepProps) {
  const { draft, catalogue, paramErrors, conditionError, serverErrors, onParams, onCondition, onChangeTrigger, onNext } = props
  const { t } = useTranslation()
  const trigger = draft.trigger
  if (!trigger) return null
  const entry = findEntry(catalogue, 'trigger', trigger.service, trigger.action)
  const service = serviceName(catalogue, trigger.service)
  const paths = entry ? outputKeyPaths(entry.output, triggerId) : []
  const condition = draft.condition

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4 rounded-3xl bg-violet px-5 py-4">
        <Mark letters={serviceMark(trigger.service, service)} solid />
        <p className="flex-1 min-w-0">
          <span className="block type-overline">{t('builder.trigger.when')}</span>
          <span className="block text-lg font-extrabold">
            {t('builder.stepName', { step: entryName(catalogue, 'trigger', trigger.service, trigger.action), service })}
          </span>
        </p>
        <button type="button" onClick={onChangeTrigger} className="min-h-11 px-2 rounded-s text-sm font-bold underline cursor-pointer hover:bg-glass">
          {t('builder.trigger.change')}
        </button>
      </div>

      {(serverErrors[''] ?? []).map((message) => (
        <p key={message} className="type-body-s font-semibold text-danger">
          {message}
        </p>
      ))}

      {entry && (
        <ParamsForm
          stepId={triggerId}
          schema={entry.params}
          values={trigger.params}
          errors={paramErrors}
          serverErrors={serverErrors}
          sources={[]}
          onChange={onParams}
        />
      )}

      {condition ? (
        <section aria-labelledby="condition-title" className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 id="condition-title" className="type-row-title">
              {t('builder.condition.title')}
            </h2>
            <button type="button" onClick={() => onCondition(null)} className="min-h-11 px-2 rounded-s text-sm font-bold underline cursor-pointer hover:bg-line">
              {t('builder.condition.remove')}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldShell id="condition-left" label={t('builder.condition.left')} error={conditionError || undefined} required className="max-w-none">
              <select
                id="condition-left"
                className={controlClass}
                value={condition.left}
                aria-required="true"
                aria-invalid={conditionError ? true : undefined}
                aria-describedby={conditionError ? 'condition-left-error' : undefined}
                onChange={(event) => onCondition({ ...condition, left: event.target.value })}
              >
                <option value="">{t('builder.params.choose')}</option>
                {paths.map((path) => (
                  <option key={path.path} value={placeholder(path.path)}>
                    {path.description ?? path.path}
                  </option>
                ))}
                {/* A saved condition may read something the list does not offer: keep it. */}
                {condition.left && !paths.some((path) => placeholder(path.path) === condition.left) && (
                  <option value={condition.left}>{condition.left}</option>
                )}
              </select>
            </FieldShell>
            <FieldShell id="condition-operator" label={t('builder.condition.operatorLabel')} className="max-w-none">
              <select
                id="condition-operator"
                className={controlClass}
                value={condition.operator}
                onChange={(event) => onCondition({ ...condition, operator: event.target.value as Comparison['operator'] })}
              >
                {operators.map((operator) => (
                  <option key={operator} value={operator}>
                    {t(`builder.condition.operator.${operator}`)}
                  </option>
                ))}
              </select>
            </FieldShell>
          </div>
          {condition.operator !== 'exists' && (
            <FieldShell id="condition-right" label={t('builder.condition.right')} className="max-w-none">
              <input
                id="condition-right"
                className={controlClass}
                value={condition.right}
                spellCheck={false}
                onChange={(event) => onCondition({ ...condition, right: event.target.value })}
              />
            </FieldShell>
          )}
          {condition.left.trim() !== '' && (
            <p className="type-body-s font-semibold" aria-live="polite">
              {t('builder.condition.preview', { condition: lowerFirst(describeComparison(t, condition, (left) => placeholderLabel(paths, left))) })}
            </p>
          )}
          <p className="type-caption text-muted">{t('builder.condition.otherwiseHint', { example: keyPathExample })}</p>
        </section>
      ) : (
        <Button variant="secondary" className="self-start" onClick={() => onCondition(emptyComparison)}>
          {t('builder.condition.add')}
        </Button>
      )}

      <Button className="w-full" onClick={onNext}>
        {t('builder.next')}
      </Button>
    </div>
  )
}
