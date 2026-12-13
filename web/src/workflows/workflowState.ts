import type { components } from '../api/schema.d.ts'

export type Workflow = components['schemas']['WorkflowDto']
export type RunStatus = components['schemas']['RunStatus']

// Keys under `workflows.errors` in the locale files: the screens never show the server's own text.
export type LoadErrorKey = 'signedOut' | 'notFound' | 'network' | 'server'

// `status` is null when the request never got an answer (offline, server down, CORS).
export function loadErrorKey(status: number | null): LoadErrorKey {
  if (status === null) return 'network'
  if (status === 401) return 'signedOut'
  if (status === 404) return 'notFound'
  return 'server'
}

// Same default as the server (#192); a full page means older runs may exist.
export const runsPageSize = 20

export function hasMoreRuns(received: number, limit = runsPageSize): boolean {
  return received >= limit
}

// The run history page reads its workflow from `/runs?workflow=<id>` until the router (ADR-0013) exists.
export function workflowIdFromSearch(search: string): string | null {
  const id = new URLSearchParams(search).get('workflow')?.trim()
  return id ? id : null
}

export type StepLabel = { service: string; reaction: string; branch: 'then' | 'else' }

// Run steps only carry their id: the reaction they ran comes from the workflow definition.
export function stepLabel(workflow: Workflow | null, stepId: string): StepLabel | null {
  if (!workflow) return null
  for (const branch of ['then', 'else'] as const) {
    const step = workflow.definition[branch]?.find((candidate) => candidate.id === stepId)
    if (step) return { service: step.service, reaction: step.reaction, branch }
  }
  return null
}

export function setEnabled(workflows: Workflow[], id: string, enabled: boolean): Workflow[] {
  return workflows.map((workflow) => (workflow.id === id ? { ...workflow, enabled } : workflow))
}
