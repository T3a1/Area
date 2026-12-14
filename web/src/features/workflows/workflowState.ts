import type { components } from '../../api/schema.d.ts'

export type Workflow = components['schemas']['WorkflowDto']
export type Run = components['schemas']['RunDto']
export type RunStep = components['schemas']['RunStepDto']
export type RunStatus = components['schemas']['RunStatus']

// Same default as the server: GET /workflows/{id}/runs pages by 20, newest first.
export const runsPageSize = 20

export type StepLabel = { service: string; reaction: string; branch: 'then' | 'else' }

// Which branch of the definition a run step belongs to; runs carry the service and reaction they ran.
export function stepLabel(workflow: Workflow | null, step: Pick<RunStep, 'id' | 'service' | 'reaction'>): StepLabel {
  for (const branch of ['then', 'else'] as const) {
    if (workflow?.definition[branch]?.some((candidate) => candidate.id === step.id)) {
      return { service: step.service, reaction: step.reaction, branch }
    }
  }
  return { service: step.service, reaction: step.reaction, branch: 'then' }
}

export function setEnabled(workflows: Workflow[], id: string, enabled: boolean): Workflow[] {
  return workflows.map((workflow) => (workflow.id === id ? { ...workflow, enabled } : workflow))
}

// "7 workflows · 6 on" under the title of the list (mockup 4).
export function workflowStats(workflows: Workflow[]): { total: number; active: number } {
  return { total: workflows.length, active: workflows.filter((workflow) => workflow.enabled).length }
}

// Workflows whose last run failed because a service must be connected again: one banner each.
export function needingReconnect(workflows: Workflow[]): { workflow: Workflow; service: string }[] {
  return workflows.flatMap((workflow) => (workflow.lastRun?.needsReconnect ? [{ workflow, service: workflow.lastRun.needsReconnect }] : []))
}

// The services a workflow goes through, for its card: trigger first, then the reactions of `then`.
export function workflowRoute(workflow: Workflow): { from: string; to: string | null; more: number } {
  const reactions = workflow.definition.then
  return { from: workflow.definition.trigger.service, to: reactions[0]?.service ?? null, more: Math.max(0, reactions.length - 1) }
}

// The number of reactions a workflow runs.
export function reactionCount(workflow: Workflow): number {
  return workflow.definition.then.length + (workflow.definition.else?.length ?? 0)
}
