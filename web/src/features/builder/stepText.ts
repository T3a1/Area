import type { TFunction } from 'i18next'
import type { Comparison } from './draft'

// A key path example for the condition hints: passed as a value, since i18next reads {{ }} in its own strings.
export const keyPathExample = '{{ trigger.title }}'

// The condition as a sentence: "Issue title contains « critical »". `labelOf` turns a placeholder
// such as {{ trigger.title }} into the name of the field it reads, when it is known.
export function describeComparison(t: TFunction, { left, operator, right }: Comparison, labelOf?: (left: string) => string | undefined): string {
  if (left.trim() === '') return t('builder.condition.unset')
  const subject = labelOf?.(left) ?? left
  const verb = t(`builder.condition.operator.${operator}`)
  return operator === 'exists'
    ? t('builder.condition.summaryExists', { left: subject, operator: verb })
    : t('builder.condition.summary', { left: subject, operator: verb, right })
}

// The values a step was given, on one line: "area/app · bug".
export function paramSummary(params: Record<string, unknown>): string {
  return Object.values(params)
    .filter((value) => value !== '' && value !== null && value !== undefined)
    .map((value) => (typeof value === 'string' ? value : JSON.stringify(value)))
    .join(' · ')
}

// "The issue title contains « bug »" in the middle of a sentence.
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1)
}
