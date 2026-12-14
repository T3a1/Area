import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { filterRuns, lastDayCounts, mergeRuns } from '../src/features/workflows/historyState.ts'
import {
  needingReconnect,
  reactionCount,
  setEnabled,
  stepLabel,
  workflowRoute,
  workflowStats,
  type Run,
  type Workflow,
} from '../src/features/workflows/workflowState.ts'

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

function lastRun(status: 'running' | 'succeeded' | 'failed', startedAt: string, needsReconnect: string | null = null) {
  return { status, startedAt, finishedAt: null, needsReconnect }
}

describe('stepLabel', () => {
  it('finds the branch of the step in the definition', () => {
    assert.deepEqual(stepLabel(workflow, { id: 'notify', service: 'discord', reaction: 'post_message' }), {
      service: 'discord',
      reaction: 'post_message',
      branch: 'then',
    })
    assert.equal(stepLabel(workflow, { id: 'label', service: 'github', reaction: 'add_label' }).branch, 'else')
  })

  it('still names a step removed since the run, from what the run recorded', () => {
    assert.deepEqual(stepLabel(workflow, { id: 'gone', service: 'gmail', reaction: 'send' }), {
      service: 'gmail',
      reaction: 'send',
      branch: 'then',
    })
  })
})

describe('setEnabled', () => {
  it('changes only the given workflow', () => {
    const other = { ...workflow, id: 'w2' }
    const [first, second] = setEnabled([workflow, other], 'w2', false)
    assert.equal(first.enabled, true)
    assert.equal(second.enabled, false)
  })
})

describe('reactionCount', () => {
  it('counts the reactions of both branches', () => {
    assert.equal(reactionCount(workflow), 2)
    assert.equal(reactionCount({ ...workflow, definition: { ...workflow.definition, else: undefined } }), 1)
  })
})

describe('workflowStats', () => {
  it('counts the workflows and the active ones', () => {
    assert.deepEqual(workflowStats([workflow, { ...workflow, id: 'w2', enabled: false }]), { total: 2, active: 1 })
  })
})

describe('needingReconnect', () => {
  it('lists the workflows whose last run needs a service connected again', () => {
    const reconnect = { ...workflow, id: 'w2', lastRun: lastRun('failed', '2026-12-12T09:00:00.000Z', 'discord') }
    const failed = { ...workflow, id: 'w3', lastRun: lastRun('failed', '2026-12-12T09:00:00.000Z') }
    assert.deepEqual(
      needingReconnect([workflow, reconnect, failed]).map((item) => [item.workflow.id, item.service]),
      [['w2', 'discord']],
    )
  })
})

describe('workflowRoute', () => {
  it('goes from the trigger service to the first reaction, and counts the others', () => {
    assert.deepEqual(workflowRoute(workflow), { from: 'github', to: 'discord', more: 0 })
    const more = { ...workflow, definition: { ...workflow.definition, then: [...workflow.definition.then, ...workflow.definition.then] } }
    assert.deepEqual(workflowRoute(more), { from: 'github', to: 'discord', more: 1 })
    assert.deepEqual(workflowRoute({ ...workflow, definition: { ...workflow.definition, then: [] } }), { from: 'github', to: null, more: 0 })
  })
})

function run(id: string, status: Run['status'], startedAt: string): Run {
  return { id, status, branch: 'then', startedAt, finishedAt: null, error: null, steps: [] }
}

describe('history', () => {
  const other = { ...workflow, id: 'w2', name: 'Backup' }
  const runs = mergeRuns([
    { workflow, runs: [run('a', 'succeeded', '2026-12-14T10:00:00.000Z'), run('b', 'failed', '2026-12-12T10:00:00.000Z')] },
    { workflow: other, runs: [run('c', 'running', '2026-12-14T11:00:00.000Z')] },
  ])

  it('puts the runs of every workflow together, newest first', () => {
    assert.deepEqual(
      runs.map(({ run, workflow }) => [run.id, workflow.id]),
      [
        ['c', 'w2'],
        ['a', 'w1'],
        ['b', 'w1'],
      ],
    )
  })

  it('filters by outcome', () => {
    assert.deepEqual(filterRuns(runs, 'failed').map(({ run }) => run.id), ['b'])
    assert.equal(filterRuns(runs, 'all').length, 3)
  })

  it('counts the last 24 hours only', () => {
    assert.deepEqual(lastDayCounts(runs, new Date('2026-12-14T12:00:00.000Z')), { succeeded: 1, failed: 0, running: 1 })
  })
})
