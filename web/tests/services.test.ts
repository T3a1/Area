import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { components } from '../src/api/schema.d.ts'
import { mergeServices, oauthReturnFromSearch, serviceStatus, setConnected } from '../src/features/services/servicesState.ts'
import type { CatalogueService } from '../src/lib/catalogue.ts'

function service(name: string, displayName: string, needsSubscription = true): CatalogueService {
  return { name, displayName, needsSubscription, actions: [], reactions: [] }
}

const catalogue = [service('github', 'GitHub'), service('discord', 'Discord'), service('timer', 'Timer', false)]
const since = '2026-12-10T08:00:00.000Z'

function workflow(needsReconnect: string | null): components['schemas']['WorkflowDto'] {
  return {
    id: 'w1',
    name: 'Bug triage',
    enabled: true,
    definition: { version: 1, trigger: { id: 'trigger', service: 'github', action: 'issue_opened', params: {} }, condition: null, then: [] },
    createdAt: since,
    updatedAt: since,
    lastRun: { status: 'failed', startedAt: since, finishedAt: since, needsReconnect },
  }
}

describe('mergeServices', () => {
  it('marks the subscribed services as connected, in the about.json order', () => {
    const rows = mergeServices(catalogue, [{ service: 'discord', createdAt: since }])
    assert.deepEqual(
      rows.map((row) => [row.name, row.displayName, row.connectedAt]),
      [
        ['github', 'GitHub', null],
        ['discord', 'Discord', since],
        ['timer', 'Timer', null],
      ],
    )
  })

  it('drops subscriptions to a service the server no longer lists', () => {
    const rows = mergeServices(catalogue, [{ service: 'gone', createdAt: since }])
    assert.equal(rows.length, 3)
    assert.ok(rows.every((row) => row.connectedAt === null))
  })
})

describe('serviceStatus', () => {
  it('gives the badge of each service', () => {
    const rows = mergeServices(catalogue, [{ service: 'discord', createdAt: since }])
    assert.deepEqual(rows.map(serviceStatus), ['toConnect', 'connected', 'ready'])
  })

  it('says a connection expired when a workflow failed for it', () => {
    const subscriptions = [{ service: 'discord', createdAt: since }]
    assert.equal(serviceStatus(mergeServices(catalogue, subscriptions, [workflow('discord')])[1]), 'expired')
    assert.equal(serviceStatus(mergeServices(catalogue, subscriptions, [workflow(null)])[1]), 'connected')
    // Not connected at all: "to connect", not "expired".
    assert.equal(serviceStatus(mergeServices(catalogue, [], [workflow('discord')])[1]), 'toConnect')
  })
})

describe('setConnected', () => {
  it('changes only the named service, and forgets the expiry on disconnect', () => {
    const rows = mergeServices(catalogue, [{ service: 'github', createdAt: since }], [workflow('github')])
    const next = setConnected(rows, 'github', null)
    assert.equal(next[0].connectedAt, null)
    assert.equal(next[0].expired, false)
    assert.equal(next[1], rows[1])
  })
})

describe('oauthReturnFromSearch', () => {
  it('reads the service and the result sent back by the server', () => {
    assert.deepEqual(oauthReturnFromSearch('?service=github&status=connected'), { service: 'github', status: 'connected' })
    assert.deepEqual(oauthReturnFromSearch('?status=error&service=discord'), { service: 'discord', status: 'error' })
  })

  it('ignores a plain visit or an unknown status', () => {
    assert.equal(oauthReturnFromSearch(''), null)
    assert.equal(oauthReturnFromSearch('?service=github'), null)
    assert.equal(oauthReturnFromSearch('?service=github&status=maybe'), null)
    assert.equal(oauthReturnFromSearch('?service=%20&status=connected'), null)
  })
})
