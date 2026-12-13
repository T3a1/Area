import type { Edge, Node } from '@xyflow/react'

export type NodeKind = 'trigger' | 'reaction'

export type ServiceStepData = {
  kind: NodeKind
  service: string
  // Action name for the trigger, REAction name for a reaction (ADR-0008).
  name: string
  description: string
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
