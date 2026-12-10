import type { Node } from '@xyflow/react'

export type NodeKind = 'trigger' | 'reaction'

export type StepData = {
  kind: NodeKind
  service: string
  // Action name for the trigger, REAction name for a reaction (ADR-0008).
  name: string
  description: string
}

export type StepNode = Node<StepData, 'step'>

// ADR-0008: the trigger id is always "trigger"; step ids match this and are unique.
export const triggerId = 'trigger'
const stepIdPattern = /^[a-z][a-z0-9_]*$/

const column = { x: 0, gap: 140 }

export function hasTrigger(nodes: StepNode[]): boolean {
  return nodes.some((node) => node.data.kind === 'trigger')
}

// A readable, valid and unique step id from the REAction name: post_message, post_message_2, ...
export function nextStepId(nodes: StepNode[], name: string): string {
  let base = name.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '')
  if (!stepIdPattern.test(base)) base = `step_${base}`.replace(/_+$/, '')
  const taken = new Set(nodes.map((node) => node.id))
  taken.add(triggerId)
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}_${suffix}`)) suffix += 1
  return `${base}_${suffix}`
}

// The trigger goes on top; each reaction goes below the lowest node, so nothing overlaps.
function nextPosition(nodes: StepNode[], kind: NodeKind) {
  if (kind === 'trigger') return { x: column.x, y: 0 }
  const lowest = Math.max(0, ...nodes.map((node) => node.position.y))
  return { x: column.x, y: nodes.length === 0 ? column.gap : lowest + column.gap }
}

// Adds a step and selects it. A second trigger is refused: a workflow has exactly one.
export function addStep(nodes: StepNode[], data: StepData): StepNode[] {
  if (data.kind === 'trigger' && hasTrigger(nodes)) return nodes
  const id = data.kind === 'trigger' ? triggerId : nextStepId(nodes, data.name)
  const node: StepNode = { id, type: 'step', position: nextPosition(nodes, data.kind), data, selected: true }
  return [...nodes.map((other) => (other.selected ? { ...other, selected: false } : other)), node]
}

export function removeStep(nodes: StepNode[], id: string): StepNode[] {
  return nodes.filter((node) => node.id !== id)
}
