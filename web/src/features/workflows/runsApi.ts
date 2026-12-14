import { api } from '../../api/client'
import { apiErrorKey, type Loaded } from '../../lib/apiErrors'
import { runsPageSize, type Run } from './workflowState'

export type RunPage = { runs: Run[]; nextBefore: string | null }

export async function fetchRuns(workflowId: string, before?: string): Promise<Loaded<RunPage>> {
  try {
    const { data, response } = await api.GET('/workflows/{id}/runs', {
      params: { path: { id: workflowId }, query: { limit: runsPageSize, before } },
    })
    return data ? { kind: 'ready', value: { runs: data.runs, nextBefore: data.nextBefore ?? null } } : { kind: 'error', error: apiErrorKey(response.status) }
  } catch {
    return { kind: 'error', error: 'network' }
  }
}
