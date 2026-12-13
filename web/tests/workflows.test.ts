import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  hasMoreRuns,
  loadErrorKey,
  setEnabled,
  stepLabel,
  workflowIdFromSearch,
  type Workflow,
} from '../src/workflows/workflowState.ts'

const workflow: Workflow = {
  id: 'w1',
  name: 'Bug triage',
  enabled: true,
  definition: {
    version: 1,
    trigger: { id: 'trigger', service: 'github', action: 'issue_opened', params: {} },
    condition: null,
    then: [{ id: 'notify', service: 'discord', reaction: 'post_message', params: {} }],
    else: [{ id: 'label', service: 'github', reaction: 'add_label', params: {} }],
  },
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  lastRun: null,
}

describe('loadErrorKey', () => {
  it('maps the documented answers', () => {
    assert.equal(loadErrorKey(401), 'signedOut')
    assert.equal(loadErrorKey(404), 'notFound')
  })

  it('reports a missing answer as a network problem', () => {
    assert.equal(loadErrorKey(null), 'network')
  })

  it('falls back to a server error for anything else', () => {
    assert.equal(loadErrorKey(500), 'server')
    assert.equal(loadErrorKey(400), 'server')
  })
})

describe('hasMoreRuns', () => {
  it('expects older runs only after a full page', () => {
    assert.equal(hasMoreRuns(20), true)
    assert.equal(hasMoreRuns(19), false)
    assert.equal(hasMoreRuns(0), false)
    assert.equal(hasMoreRuns(5, 5), true)
  })
})

describe('workflowIdFromSearch', () => {
  it('reads the workflow parameter', () => {
    assert.equal(workflowIdFromSearch('?workflow=w1'), 'w1')
    assert.equal(workflowIdFromSearch('?other=1&workflow=w%201'), 'w 1')
  })

  it('returns null without a usable id', () => {
    assert.equal(workflowIdFromSearch(''), null)
    assert.equal(workflowIdFromSearch('?workflow='), null)
    assert.equal(workflowIdFromSearch('?workflow=%20'), null)
  })
})

describe('stepLabel', () => {
  it('finds the step in either branch', () => {
    assert.deepEqual(stepLabel(workflow, 'notify'), { service: 'discord', reaction: 'post_message', branch: 'then' })
    assert.deepEqual(stepLabel(workflow, 'label'), { service: 'github', reaction: 'add_label', branch: 'else' })
  })

  it('returns null for a step removed since the run', () => {
    assert.equal(stepLabel(workflow, 'gone'), null)
    assert.equal(stepLabel(null, 'notify'), null)
  })

  it('accepts a definition without else branch', () => {
    const withoutElse = { ...workflow, definition: { ...workflow.definition, else: undefined } }
    assert.equal(stepLabel(withoutElse, 'label'), null)
  })
})

describe('setEnabled', () => {
  it('changes only the given workflow', () => {
    const other = { ...workflow, id: 'w2' }
    const [first, second] = setEnabled([workflow, other], 'w1', false)
    assert.equal(first.enabled, false)
    assert.equal(second, other)
  })
})
