import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { apiErrorKey, load } from '../src/lib/apiErrors.ts'
import { accountInitials, serviceMark } from '../src/lib/serviceMark.ts'
import { relativeTime } from '../src/lib/time.ts'

describe('apiErrorKey', () => {
  it('maps the documented answers', () => {
    assert.equal(apiErrorKey(400), 'refused')
    assert.equal(apiErrorKey(401), 'signedOut')
    assert.equal(apiErrorKey(404), 'notFound')
    assert.equal(apiErrorKey(503), 'notConfigured')
  })

  it('reports a missing answer as a network problem', () => {
    assert.equal(apiErrorKey(null), 'network')
  })

  it('falls back to a server error for anything else', () => {
    assert.equal(apiErrorKey(500), 'server')
  })
})

describe('load', () => {
  it('returns the data of a successful call', async () => {
    assert.deepEqual(await load(async () => ({ data: [1], response: new Response(null, { status: 200 }) })), {
      kind: 'ready',
      value: [1],
    })
  })

  it('maps the status of a failed call', async () => {
    assert.deepEqual(await load(async () => ({ data: undefined, response: new Response(null, { status: 401 }) })), {
      kind: 'error',
      error: 'signedOut',
    })
  })

  it('reports a call that throws as a network problem', async () => {
    assert.deepEqual(
      await load(async () => {
        throw new TypeError('Failed to fetch')
      }),
      { kind: 'error', error: 'network' },
    )
  })
})

describe('relativeTime', () => {
  // Local times, so the day boundaries hold in any time zone.
  const now = new Date(2026, 11, 14, 12, 0)
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString()
  // Intl puts narrow no-break spaces in some languages: compare plain text.
  const when = (iso: string, language: string) => relativeTime(iso, now, language).replace(/[\u00a0\u202f]/g, ' ')

  it('counts minutes, then hours, for a recent run', () => {
    assert.equal(when(at(14, 11, 48), 'en'), '12 min. ago')
    assert.equal(when(at(14, 11, 48), 'fr'), 'il y a 12 min')
    assert.equal(when(at(14, 9, 0), 'en'), '3 hr. ago')
  })

  it('gives the hour, then "yesterday", then the date', () => {
    assert.equal(when(at(14, 1, 5), 'en'), '01:05 AM')
    assert.equal(when(at(13, 18, 40), 'fr'), 'hier, 18:40')
    assert.equal(when(at(10, 9, 0), 'fr'), '10 déc., 09:00')
  })
})

describe('serviceMark', () => {
  it('uses the letters of the mockups for known services', () => {
    assert.equal(serviceMark('github', 'GitHub'), 'GH')
    assert.equal(serviceMark('discord', 'Discord'), 'DC')
  })

  it('takes the first two letters of any other service', () => {
    assert.equal(serviceMark('timer', 'Timer'), 'TI')
    assert.equal(serviceMark('x', '* Hue lights'), 'HU')
  })

  it('takes the avatar letters from the e-mail', () => {
    assert.equal(accountInitials('ada.lovelace@example.com'), 'AD')
    assert.equal(accountInitials('@example.com'), '?')
  })
})
