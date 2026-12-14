import type { components } from '../../api/schema.d.ts'
import { findEntry, type CatalogueService } from '../../lib/catalogue.ts'
import { outputKeyPaths, type KeyPathSource } from './keyPaths.ts'
import { fromParams, paramErrors, toParams, type ParamError } from './params.ts'

// The workflow being written in the 3-step flow (docs/design/mockup/web, 6 to 9), and how it becomes
// the ADR-0008 definition the server stores. Pure functions only, tested in tests/builder.test.ts.

export type WorkflowDefinition = components['schemas']['WorkflowDefinitionDto']
type FieldError = components['schemas']['FieldErrorDto']

// What a params form holds: the text in each field, converted by `toParams` when saving.
export type ParamValues = Record<string, string>

// ADR-0008 operators; `right` is ignored for `exists`.
export const operators = ['equals', 'not_equals', 'contains', 'exists', 'gt', 'lt'] as const
export type Operator = (typeof operators)[number]
export type Comparison = { left: string; operator: Operator; right: string }
export const emptyComparison: Comparison = { left: '', operator: 'equals', right: '' }

export type Branch = 'then' | 'else'
export type DraftTrigger = { service: string; action: string; params: ParamValues }
export type DraftStep = { id: string; service: string; reaction: string; params: ParamValues }

// `else` only runs when there is a condition and it is false ("Otherwise" in the flow).
export type Draft = {
  name: string
  trigger: DraftTrigger | null
  condition: Comparison | null
  then: DraftStep[]
  else: DraftStep[]
}

export const emptyDraft: Draft = { name: '', trigger: null, condition: null, then: [], else: [] }

// ADR-0008: the trigger id is always "trigger"; step ids match this pattern and are unique.
export const triggerId = 'trigger'
// The condition has no id in the workflow format: this one names it for errors and pickers.
export const conditionId = 'condition'
export const stepIdPattern = /^[a-z][a-z0-9_]*$/

function stepIds(draft: Draft): string[] {
  return [triggerId, conditionId, ...draft.then.map((step) => step.id), ...draft.else.map((step) => step.id)]
}

// A readable, valid and unique step id from the REAction name: post_message, post_message_2, ...
export function nextStepId(taken: string[], name: string): string {
  let base = name.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!stepIdPattern.test(base)) base = `step_${base}`.replace(/_+$/, '')
  const used = new Set([...taken, triggerId, conditionId])
  if (!used.has(base)) return base
  let suffix = 2
  while (used.has(`${base}_${suffix}`)) suffix += 1
  return `${base}_${suffix}`
}

// Picking the same trigger again keeps what was typed; another one starts from empty fields.
export function setTrigger(draft: Draft, service: string, action: string): Draft {
  const same = draft.trigger?.service === service && draft.trigger.action === action
  return { ...draft, trigger: same && draft.trigger ? draft.trigger : { service, action, params: {} } }
}

export function addReaction(draft: Draft, branch: Branch, service: string, reaction: string): { draft: Draft; id: string } {
  const id = nextStepId(stepIds(draft), reaction)
  return { draft: { ...draft, [branch]: [...draft[branch], { id, service, reaction, params: {} }] }, id }
}

export function removeReaction(draft: Draft, id: string): Draft {
  return { ...draft, then: draft.then.filter((step) => step.id !== id), else: draft.else.filter((step) => step.id !== id) }
}

// The trigger's params, or a reaction's, by step id.
export function updateParams(draft: Draft, id: string, params: ParamValues): Draft {
  if (id === triggerId) return draft.trigger ? { ...draft, trigger: { ...draft.trigger, params } } : draft
  const update = (steps: DraftStep[]) => steps.map((step) => (step.id === id ? { ...step, params } : step))
  return { ...draft, then: update(draft.then), else: update(draft.else) }
}

// No condition means no "otherwise": its reactions go with it, they could never run.
export function setCondition(draft: Draft, condition: Comparison | null): Draft {
  if (!condition) return { ...draft, condition: null, else: [] }
  // `exists` has no right side (ADR-0008): clear it so a stale value never reaches the workflow.
  return { ...draft, condition: condition.operator === 'exists' ? { ...condition, right: '' } : condition }
}

// Problems found before sending; keys under `builder.problems` in the locale files.
export type DraftProblem =
  | { kind: 'noName' }
  | { kind: 'noTrigger' }
  | { kind: 'noReaction' }
  | { kind: 'conditionUnset' }
  | { kind: 'unknownStep'; stepId: string }
  | { kind: 'params'; stepId: string; errors: Record<string, ParamError> }

// Step 2 of the flow: the trigger's settings and the condition.
export function triggerProblems(draft: Draft, catalogue: CatalogueService[]): DraftProblem[] {
  if (!draft.trigger) return [{ kind: 'noTrigger' }]
  const problems: DraftProblem[] = []
  const entry = findEntry(catalogue, 'trigger', draft.trigger.service, draft.trigger.action)
  if (!entry) problems.push({ kind: 'unknownStep', stepId: triggerId })
  else {
    const errors = paramErrors(entry.params, draft.trigger.params)
    if (Object.keys(errors).length > 0) problems.push({ kind: 'params', stepId: triggerId, errors })
  }
  if (draft.condition && draft.condition.left.trim() === '') problems.push({ kind: 'conditionUnset' })
  return problems
}

// Everything that keeps the draft from being saved.
export function draftProblems(draft: Draft, catalogue: CatalogueService[]): DraftProblem[] {
  const problems: DraftProblem[] = draft.name.trim() === '' ? [{ kind: 'noName' }] : []
  problems.push(...triggerProblems(draft, catalogue))
  if (draft.then.length === 0) problems.push({ kind: 'noReaction' })
  for (const step of [...draft.then, ...draft.else]) {
    const entry = findEntry(catalogue, 'reaction', step.service, step.reaction)
    if (!entry) problems.push({ kind: 'unknownStep', stepId: step.id })
    else {
      const errors = paramErrors(entry.params, step.params)
      if (Object.keys(errors).length > 0) problems.push({ kind: 'params', stepId: step.id, errors })
    }
  }
  return problems
}

// The param errors of one step, from a list of problems.
export function stepParamErrors(problems: DraftProblem[], stepId: string): Record<string, ParamError> {
  const found = problems.find((problem) => problem.kind === 'params' && problem.stepId === stepId)
  return found?.kind === 'params' ? found.errors : {}
}

// `{{ trigger.title }}` stays a string; a number typed for gt / lt becomes a number.
function conditionValue(value: string, operator: Operator): unknown {
  const trimmed = value.trim()
  if ((operator === 'gt' || operator === 'lt') && trimmed !== '' && Number.isFinite(Number(trimmed))) return Number(trimmed)
  return value
}

export function toCondition(comparison: Comparison): Record<string, unknown> {
  const condition: Record<string, unknown> = { left: comparison.left.trim(), operator: comparison.operator }
  if (comparison.operator !== 'exists') condition.right = conditionValue(comparison.right, comparison.operator)
  return condition
}

function isComparison(value: unknown): value is { left: unknown; operator: unknown; right?: unknown } {
  return typeof value === 'object' && value !== null && 'left' in value && 'operator' in value
}

// ADR-0008 allows `{ all: [...] }` / `{ any: [...] }`: the flow edits one comparison, the first one.
export function readComparison(condition: unknown): Comparison {
  let first: unknown = condition
  if (typeof condition === 'object' && condition !== null && !isComparison(condition)) {
    const group = (condition as { all?: unknown[]; any?: unknown[] }).all ?? (condition as { any?: unknown[] }).any
    first = group?.[0]
  }
  if (!isComparison(first)) return emptyComparison
  const operator = operators.find((candidate) => candidate === first.operator) ?? 'equals'
  return {
    left: typeof first.left === 'string' ? first.left : JSON.stringify(first.left),
    operator,
    right: first.right === undefined ? '' : typeof first.right === 'string' ? first.right : JSON.stringify(first.right),
  }
}

export type BuildResult = { definition: WorkflowDefinition } | { problems: DraftProblem[] }

// The definition the server stores, or everything that keeps the draft from being valid.
export function draftToDefinition(draft: Draft, catalogue: CatalogueService[]): BuildResult {
  const problems = draftProblems(draft, catalogue)
  if (problems.length > 0 || !draft.trigger) return { problems }
  const trigger = draft.trigger
  const triggerEntry = findEntry(catalogue, 'trigger', trigger.service, trigger.action)
  const step = ({ id, service, reaction, params }: DraftStep) => {
    const entry = findEntry(catalogue, 'reaction', service, reaction)
    return { id, service, reaction, params: entry ? toParams(entry.params, params) : {} }
  }
  return {
    definition: {
      version: 1,
      trigger: {
        id: triggerId,
        service: trigger.service,
        action: trigger.action,
        params: triggerEntry ? toParams(triggerEntry.params, trigger.params) : {},
      },
      condition: draft.condition ? toCondition(draft.condition) : null,
      then: draft.then.map(step),
      else: draft.condition ? draft.else.map(step) : [],
    },
  }
}

// A saved workflow back in the flow, to edit it.
export function definitionToDraft(name: string, definition: WorkflowDefinition): Draft {
  const step = ({ id, service, reaction, params }: WorkflowDefinition['then'][number]): DraftStep => ({
    id,
    service,
    reaction,
    params: fromParams(params),
  })
  return {
    name,
    trigger: { service: definition.trigger.service, action: definition.trigger.action, params: fromParams(definition.trigger.params) },
    condition: definition.condition ? readComparison(definition.condition) : null,
    then: definition.then.map(step),
    else: (definition.else ?? []).map(step),
  }
}

// What a step can read: the trigger's output, then the output of the steps before it in its branch.
// The condition and the reactions can read the trigger; the trigger reads nothing.
export function keyPathSources(
  draft: Draft,
  catalogue: CatalogueService[],
  stepId: string,
  label: (kind: 'trigger' | 'reaction', service: string, name: string) => string,
): KeyPathSource[] {
  if (!draft.trigger || stepId === triggerId) return []
  const sources: KeyPathSource[] = []
  const triggerEntry = findEntry(catalogue, 'trigger', draft.trigger.service, draft.trigger.action)
  const triggerPaths = triggerEntry ? outputKeyPaths(triggerEntry.output, triggerId) : []
  if (triggerPaths.length > 0) {
    sources.push({ id: triggerId, label: label('trigger', draft.trigger.service, draft.trigger.action), paths: triggerPaths })
  }
  // The condition, and a step in no branch, only read the trigger.
  const branch = [draft.then, draft.else].find((steps) => steps.some((step) => step.id === stepId)) ?? []
  for (const step of branch) {
    if (step.id === stepId) break
    const entry = findEntry(catalogue, 'reaction', step.service, step.reaction)
    const paths = entry ? outputKeyPaths(entry.output, step.id) : []
    if (paths.length > 0) sources.push({ id: step.id, label: label('reaction', step.service, step.reaction), paths })
  }
  return sources
}

// Server errors (400 InvalidWorkflowDto) sorted by where to show them.
export type PlacedErrors = {
  name: string[]
  steps: Record<string, { field: string | null; message: string }[]>
  general: string[]
}

// `definition.then.0.params.channel` -> the step with id then[0].id, field `channel`.
export function placeServerErrors(definition: WorkflowDefinition | null, errors: FieldError[]): PlacedErrors {
  const placed: PlacedErrors = { name: [], steps: {}, general: [] }
  const add = (stepId: string, field: string | null, message: string) => {
    ;(placed.steps[stepId] ??= []).push({ field, message })
  }
  for (const { path, message } of errors) {
    const parts = path.split('.')
    if (parts[0] === 'name') {
      placed.name.push(message)
      continue
    }
    const [root, section, index, kind, field] = parts[0] === 'definition' ? parts : ['definition', ...parts]
    const paramField = kind === 'params' ? (field ?? null) : null
    if (root !== 'definition' || !section) placed.general.push(message)
    else if (section === 'trigger') add(triggerId, index === 'params' ? (kind ?? null) : null, message)
    else if (section === 'condition') add(conditionId, null, message)
    else if ((section === 'then' || section === 'else') && definition) {
      const step = definition[section]?.[Number(index)]
      if (step) add(step.id, paramField, message)
      else placed.general.push(message)
    } else placed.general.push(message)
  }
  return placed
}
