import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  iconSrc,
  mergeServices,
  oauthReturnFromSearch,
  serviceErrorKey,
  setConnected,
} from '../src/services/servicesState.ts'

function aboutService(name: string, displayName: string) {
  return {
    name,
    display_name: displayName,
    icon_url: `/static/services/${name}.png`,
    needs_subscription: true,
    actions: [],
    reactions: [],
  }
}

const about = [aboutService('github', 'GitHub'), aboutService('discord', 'Discord'), aboutService('timer', 'Timer')]

describe('mergeServices', () => {
  it('marks the subscribed services as connected, in the about.json order', () => {
    const rows = mergeServices(about, [{ service: 'discord', createdAt: '2026-12-10T08:00:00.000Z' }])
    assert.deepEqual(
      rows.map((row) => [row.name, row.displayName, row.connectedAt]),
      [
        ['github', 'GitHub', null],
        ['discord', 'Discord', '2026-12-10T08:00:00.000Z'],
        ['timer', 'Timer', null],
      ],
    )
    assert.equal(rows[0].iconUrl, '/static/services/github.png')
  })

  it('drops subscriptions to a service the server no longer lists', () => {
    const rows = mergeServices(about, [{ service: 'gone', createdAt: '2026-12-10T08:00:00.000Z' }])
    assert.equal(rows.length, 3)
    assert.ok(rows.every((row) => row.connectedAt === null))
  })
})

describe('setConnected', () => {
  it('changes only the named service', () => {
    const rows = mergeServices(about, [{ service: 'github', createdAt: '2026-12-10T08:00:00.000Z' }])
    const next = setConnected(rows, 'github', null)
    assert.equal(next[0].connectedAt, null)
    assert.equal(next[1], rows[1])
  })
})

describe('iconSrc', () => {
  it('serves server paths through the API base address', () => {
    assert.equal(iconSrc('/api', '/static/services/github.png'), '/api/static/services/github.png')
    assert.equal(iconSrc('http://localhost:8080', '/static/x.png'), 'http://localhost:8080/static/x.png')
  })

  it('keeps absolute addresses as they are', () => {
    assert.equal(iconSrc('/api', 'https://cdn.example.com/x.png'), 'https://cdn.example.com/x.png')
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

describe('serviceErrorKey', () => {
  it('maps the documented answers', () => {
    assert.equal(serviceErrorKey(400), 'refused')
    assert.equal(serviceErrorKey(401), 'signedOut')
    assert.equal(serviceErrorKey(404), 'unknownService')
    assert.equal(serviceErrorKey(503), 'notConfigured')
  })

  it('reports a missing answer as a network problem', () => {
    assert.equal(serviceErrorKey(null), 'network')
  })

  it('falls back to a server error for anything else', () => {
    assert.equal(serviceErrorKey(500), 'server')
  })
})
