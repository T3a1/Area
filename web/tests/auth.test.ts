import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseSession } from '../src/api/session.ts'
import { serverErrorKey, validateCredentials } from '../src/auth/authErrors.ts'

const now = new Date('2026-12-13T12:00:00Z')

describe('validateCredentials', () => {
  it('accepts a valid address and password', () => {
    assert.deepEqual(validateCredentials('ada@example.com', 'correct horse battery', true), {})
  })

  it('asks for both fields when they are empty', () => {
    assert.deepEqual(validateCredentials('  ', '', false), { email: 'emailRequired', password: 'passwordRequired' })
  })

  it('refuses an address without @', () => {
    assert.equal(validateCredentials('ada.example.com', 'x', false).email, 'emailInvalid')
  })

  it('checks the password length only for a new password', () => {
    assert.equal(validateCredentials('ada@example.com', 'short', true).password, 'passwordTooShort')
    assert.equal(validateCredentials('ada@example.com', 'short', false).password, undefined)
    assert.equal(validateCredentials('ada@example.com', '123456789012', true).password, undefined)
  })
})

describe('serverErrorKey', () => {
  it('maps the documented answers of each request', () => {
    assert.equal(serverErrorKey('register', 400), 'invalidRequest')
    assert.equal(serverErrorKey('confirm', 400), 'tokenInvalid')
    assert.equal(serverErrorKey('login', 401), 'wrongCredentials')
    assert.equal(serverErrorKey('login', 403), 'notConfirmed')
  })

  it('reports a missing answer as a network problem', () => {
    assert.equal(serverErrorKey('login', null), 'network')
  })

  it('falls back to a server error for anything else', () => {
    assert.equal(serverErrorKey('login', 500), 'server')
    assert.equal(serverErrorKey('register', 429), 'server')
    assert.equal(serverErrorKey('confirm', 403), 'server')
  })
})

describe('parseSession', () => {
  const session = { token: 'abc', expiresAt: '2026-12-20T12:00:00.000Z' }

  it('reads a session that has not expired', () => {
    assert.deepEqual(parseSession(JSON.stringify(session), now), session)
  })

  it('drops an expired session', () => {
    assert.equal(parseSession(JSON.stringify({ ...session, expiresAt: '2026-12-13T11:59:59Z' }), now), null)
  })

  it('drops missing or malformed values', () => {
    assert.equal(parseSession(null, now), null)
    assert.equal(parseSession('not json', now), null)
    assert.equal(parseSession('"abc"', now), null)
    assert.equal(parseSession(JSON.stringify({ token: '', expiresAt: session.expiresAt }), now), null)
    assert.equal(parseSession(JSON.stringify({ token: 'abc', expiresAt: 'soon' }), now), null)
  })
})
