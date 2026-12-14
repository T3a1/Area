import type { TFunction } from 'i18next'
import type { Comparison, StepData } from './builderState'

// A key path example for the condition hints: passed as a value, since i18next reads {{ }} in its own strings.
export const keyPathExample = '{{ trigger.title }}'
// The same for a number parameter, which can also read a number from an earlier step.
export const numberKeyPathExample = '{{ trigger.number }}'

// The condition as a sentence: "{{ trigger.title }} contains critical".
export function describeComparison(t: TFunction, { left, operator, right }: Comparison): string {
  if (left.trim() === '') return t('builder.condition.unset')
  const verb = t(`builder.condition.operator.${operator}`)
  return operator === 'exists'
    ? t('builder.condition.summaryExists', { left, operator: verb })
    : t('builder.condition.summary', { left, operator: verb, right })
}

// What the user reads for a step: its catalogue description, or the condition sentence.
export function describeStep(t: TFunction, data: StepData): string {
  return data.kind === 'condition' ? describeComparison(t, data.comparison) : data.description
}

// The accessible name of a step everywhere it is listed: "Reaction: Post a message (discord)".
export function stepLabel(t: TFunction, data: StepData): string {
  if (data.kind === 'condition') {
    return t('builder.condition.label', { description: describeComparison(t, data.comparison) })
  }
  return t('builder.node.label', {
    kind: t(`builder.kind.${data.kind}`),
    description: data.description,
    service: data.service,
  })
}
