import type { Edge, Node } from '@xyflow/react'
import type { NodeSchema } from '../api/about.ts'
import type { components } from '../api/schema.d.ts'

export type NodeKind = 'trigger' | 'reaction'

// What the user typed in a parameter field: text, or the state of a checkbox.
export type ParamInput = string | boolean

export type ServiceStepData = {
  kind: NodeKind
  service: string
  // Action name for the trigger, REAction name for a reaction (ADR-0008).
  name: string
  description: string
  // The node's parameter schema from about.json (ADR-0011), and the values typed in its form.
  paramsSchema: NodeSchema
  params: Record<string, ParamInput>
}

// ADR-0008 operators; `right` is ignored for `exists`.
export const operators = ['equals', 'not_equals', 'contains', 'exists', 'gt', 'lt'] as const
export type Operator = (typeof operators)[number]

export type Comparison = { left: string; operator: Operator; right: string }

export type ConditionData = { kind: 'condition'; comparison: Comparison }

export type StepData = ServiceStepData | ConditionData

export type StepNode = Node<StepData, 'step'>

// A link runs the target right after the source: the builder keeps one chain (ADR-0008).
export type Link = Edge

// ADR-0008: the trigger id is always "trigger"; step ids match this and are unique.
export const triggerId = 'trigger'
// The condition has no id in the workflow format: this one only names its node on the canvas.
export const conditionId = 'condition'
const stepIdPattern = /^[a-z][a-z0-9_]*$/

const column = { x: 0, gap: 200 }

export function hasTrigger(nodes: StepNode[]): boolean {
  return nodes.some((node) => node.data.kind === 'trigger')
}

export function hasCondition(nodes: StepNode[]): boolean {
  return nodes.some((node) => node.data.kind === 'condition')
}

// A readable, valid and unique step id from the REAction name: post_message, post_message_2, ...
export function nextStepId(nodes: StepNode[], name: string): string {
  let base = name.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!stepIdPattern.test(base)) base = `step_${base}`.replace(/_+$/, '')
  const taken = new Set(nodes.map((node) => node.id))
  taken.add(triggerId)
  taken.add(conditionId)
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}_${suffix}`)) suffix += 1
  return `${base}_${suffix}`
}

// The trigger goes on top; every other step goes below the lowest node, so nothing overlaps.
function nextPosition(nodes: StepNode[], kind: StepData['kind']) {
  if (kind === 'trigger') return { x: column.x, y: 0 }
  const lowest = Math.max(0, ...nodes.map((node) => node.position.y))
  return { x: column.x, y: nodes.length === 0 ? column.gap : lowest + column.gap }
}

function stepId(nodes: StepNode[], data: StepData): string {
  if (data.kind === 'trigger') return triggerId
  if (data.kind === 'condition') return conditionId
  return nextStepId(nodes, data.name)
}

// Adds a step and selects it. A second trigger or condition is refused: a workflow has at most one of each.
export function addStep(nodes: StepNode[], data: StepData): StepNode[] {
  if (data.kind === 'trigger' && hasTrigger(nodes)) return nodes
  if (data.kind === 'condition' && hasCondition(nodes)) return nodes
  const id = stepId(nodes, data)
  const node: StepNode = { id, type: 'step', position: nextPosition(nodes, data.kind), data, selected: true }
  return [...nodes.map((other) => (other.selected ? { ...other, selected: false } : other)), node]
}

export function removeStep(nodes: StepNode[], id: string): StepNode[] {
  return nodes.filter((node) => node.id !== id)
}

export const emptyComparison: Comparison = { left: '', operator: 'equals', right: '' }

export function updateCondition(nodes: StepNode[], comparison: Comparison): StepNode[] {
  // `exists` has no right side (ADR-0008): clear it so a stale value never reaches the workflow.
  const next = comparison.operator === 'exists' ? { ...comparison, right: '' } : comparison
  return nodes.map((node) =>
    node.data.kind === 'condition' ? { ...node, data: { kind: 'condition', comparison: next } } : node,
  )
}

// Replaces the typed values of one trigger or reaction.
export function updateParams(nodes: StepNode[], id: string, params: Record<string, ParamInput>): StepNode[] {
  return nodes.map((node) =>
    node.id === id && node.data.kind !== 'condition' ? { ...node, data: { ...node.data, params } } : node,
  )
}

export type LinkError = 'same' | 'intoTrigger' | 'conditionAfterTrigger' | 'sourceTaken' | 'targetTaken' | 'cycle'

export function linkId(source: string, target: string): string {
  return `${source}->${target}`
}

// Checks a new link against the ADR-0008 shape: one chain from the trigger, the condition right after it.
export function checkLink(nodes: StepNode[], links: Link[], source: string, target: string): LinkError | null {
  if (source === target) return 'same'
  if (target === triggerId) return 'intoTrigger'
  const targetNode = nodes.find((node) => node.id === target)
  if (targetNode?.data.kind === 'condition' && source !== triggerId) return 'conditionAfterTrigger'
  if (links.some((link) => link.source === source)) return 'sourceTaken'
  if (links.some((link) => link.target === target)) return 'targetTaken'
  // Each step has one next step at most, so following them from the target either ends or comes back.
  for (let current: string | undefined = target; current; ) {
    if (current === source) return 'cycle'
    current = links.find((link) => link.source === current)?.target
  }
  return null
}

export function connect(links: Link[], source: string, target: string): Link[] {
  return [...links, { id: linkId(source, target), source, target }]
}

export function disconnect(links: Link[], id: string): Link[] {
  return links.filter((link) => link.id !== id)
}

// The links that touched the removed steps go with them.
export function linksWithout(links: Link[], ids: string[]): Link[] {
  return links.filter((link) => !ids.includes(link.source) && !ids.includes(link.target))
}

export type WorkflowDefinition = components['schemas']['WorkflowDefinitionDto']
type ParamValue = string | number | boolean

// The parameter fields the builder can render; `array` and `object` parameters have no form yet.
export function isFormField(schema: NodeSchema): boolean {
  return schema.type !== 'array' && schema.type !== 'object'
}

export function isRequired(schema: NodeSchema, key: string): boolean {
  return schema.required?.includes(key) ?? false
}

export type ParamError = 'required' | 'notNumber' | 'notInteger' | 'unsupported'

// A whole value that is one key path keeps the type of what it reads (ADR-0008, ADR-0011): "{{ trigger.number }}".
const singleKeyPath = /^\{\{\s*[^{}\s]+\s*\}\}$/

// Turns what the user typed into the value the workflow stores, or says why it cannot.
// `undefined` means "leave the parameter out".
export function paramValue(
  schema: NodeSchema,
  input: ParamInput | undefined,
  required: boolean,
): { value: ParamValue | undefined } | { error: ParamError } {
  if (!isFormField(schema)) return required ? { error: 'unsupported' } : { value: undefined }
  if (schema.type === 'boolean') {
    // An untouched checkbox is false: send it only when the server needs it.
    if (typeof input === 'boolean') return { value: input }
    return { value: required ? false : undefined }
  }
  const text = typeof input === 'string' ? input : ''
  if (text.trim() === '') return required ? { error: 'required' } : { value: undefined }
  if (schema.type === 'string') return { value: text }
  const trimmed = text.trim()
  if (singleKeyPath.test(trimmed)) return { value: trimmed }
  const number = Number(trimmed)
  if (!Number.isFinite(number)) return { error: 'notNumber' }
  if (schema.type === 'integer' && !Number.isInteger(number)) return { error: 'notInteger' }
  return { value: number }
}

export type DefinitionError =
  | { code: 'noTrigger' | 'noReaction' | 'conditionUnset' }
  | { code: 'unlinked'; step: string }
  | { code: ParamError; step: string; param: string }

export type DefinitionResult = { ok: true; definition: WorkflowDefinition } | { ok: false; errors: DefinitionError[] }

function paramsOf(id: string, data: ServiceStepData, errors: DefinitionError[]): Record<string, ParamValue> {
  const params: Record<string, ParamValue> = {}
  for (const [key, schema] of Object.entries(data.paramsSchema.properties ?? {})) {
    const result = paramValue(schema, data.params[key], isRequired(data.paramsSchema, key))
    if ('error' in result) errors.push({ code: result.error, step: id, param: key })
    else if (result.value !== undefined) params[key] = result.value
  }
  return params
}

// The steps in run order: the trigger, then each next step along the links.
function chain(nodes: StepNode[], links: Link[]): StepNode[] {
  const ordered: StepNode[] = []
  for (let current = nodes.find((node) => node.id === triggerId); current; ) {
    ordered.push(current)
    const next: string | undefined = links.find((link) => link.source === current?.id)?.target
    current = nodes.find((node) => node.id === next && !ordered.includes(node))
  }
  return ordered
}

// Turns the canvas into the workflow definition the server stores (ADR-0008), or lists what is missing.
// The MVP builder fills `then` only: `else` and condition groups come with builder v2 (F11).
export function buildDefinition(nodes: StepNode[], links: Link[]): DefinitionResult {
  const errors: DefinitionError[] = []
  const triggerNode = nodes.find((node) => node.id === triggerId)
  if (triggerNode?.data.kind !== 'trigger') errors.push({ code: 'noTrigger' })
  if (nodes.every((node) => node.data.kind !== 'reaction')) errors.push({ code: 'noReaction' })
  const triggerParams = triggerNode?.data.kind === 'trigger' ? paramsOf(triggerId, triggerNode.data, errors) : {}

  // Without a trigger nothing is linked yet: "no trigger" already says what to do first.
  const ordered = chain(nodes, links)
  if (triggerNode) {
    for (const node of nodes) {
      if (!ordered.includes(node)) errors.push({ code: 'unlinked', step: node.id })
    }
  }

  const conditionNode = ordered.find((node) => node.data.kind === 'condition')
  const comparison = conditionNode?.data.kind === 'condition' ? conditionNode.data.comparison : null
  if (comparison && comparison.left.trim() === '') errors.push({ code: 'conditionUnset' })

  const then: WorkflowDefinition['then'] = []
  for (const node of ordered) {
    if (node.data.kind !== 'reaction') continue
    const params = paramsOf(node.id, node.data, errors)
    then.push({ id: node.id, service: node.data.service, reaction: node.data.name, params })
  }

  if (errors.length > 0 || triggerNode?.data.kind !== 'trigger') return { ok: false, errors }
  return {
    ok: true,
    definition: {
      version: 1,
      trigger: {
        id: triggerId,
        service: triggerNode.data.service,
        action: triggerNode.data.name,
        params: triggerParams,
      },
      condition: comparison ? conditionValue(comparison) : null,
      then,
      else: [],
    },
  }
}

// `exists` has no right side in the workflow format (ADR-0008).
function conditionValue({ left, operator, right }: Comparison): Record<string, string> {
  return operator === 'exists' ? { left, operator } : { left, operator, right }
}
