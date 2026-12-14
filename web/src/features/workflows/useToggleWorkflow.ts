import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../api/client'
import { apiErrorKey, type ApiErrorKey } from '../../lib/apiErrors'
import type { Workflow } from './workflowState'

// Turns a workflow on or off: shown at once, put back if the server refuses (list and detail pages).
export function useToggleWorkflow(apply: (id: string, update: (workflow: Workflow) => Workflow) => void) {
  const { t } = useTranslation()
  // Ids with a request on the way: a second click waits for the first answer.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [announcement, setAnnouncement] = useState('')
  const [error, setError] = useState('')

  async function toggle(workflow: Workflow) {
    if (pending.has(workflow.id)) return
    const enabled = !workflow.enabled
    setPending((ids) => new Set(ids).add(workflow.id))
    setError('')
    setAnnouncement('')
    apply(workflow.id, (current) => ({ ...current, enabled }))

    let failure: ApiErrorKey | null = null
    try {
      const params = { params: { path: { id: workflow.id } } }
      const { data, response } = enabled
        ? await api.POST('/workflows/{id}/enable', params)
        : await api.POST('/workflows/{id}/disable', params)
      if (data) apply(workflow.id, () => data)
      else failure = apiErrorKey(response.status)
    } catch {
      failure = 'network'
    }

    if (failure) {
      apply(workflow.id, (current) => ({ ...current, enabled: !enabled }))
      const action = t(enabled ? 'workflows.toggle.enableFailed' : 'workflows.toggle.disableFailed', { name: workflow.name })
      setError(`${action} ${t(`errors.${failure}`)}`)
    } else {
      setAnnouncement(t(enabled ? 'workflows.toggle.enabled' : 'workflows.toggle.disabled', { name: workflow.name }))
    }
    setPending((ids) => {
      const next = new Set(ids)
      next.delete(workflow.id)
      return next
    })
  }

  return { toggle, pending, announcement, error }
}
