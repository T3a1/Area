import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseSession } from '../src/api/session.ts'
import { serverErrorKey, validateCredentials } from '../src/features/auth/authErrors.ts'
import {
  codeChallenge,
  googleErrorKey,
  googleStartUrl,
  parseAttempt,
  randomValue,
  readGoogleReturn,
} from '../src/features/auth/googleSignIn.ts'
import { passwordStrength } from '../src/features/auth/passwordStrength.ts'
import { safeRedirect } from '../src/features/auth/redirect.ts'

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

  it('asks for the same password twice on sign-up', () => {
    assert.equal(validateCredentials('ada@example.com', 'correct horse battery', true, 'correct horse').confirmation, 'passwordMismatch')
    assert.equal(validateCredentials('ada@example.com', 'correct horse battery', true, 'correct horse battery').confirmation, undefined)
    assert.equal(validateCredentials('ada@example.com', 'correct horse battery', true).confirmation, undefined)
  })
})

describe('passwordStrength', () => {
  it('shows no bar for an empty password and one for a too short one', () => {
    assert.equal(passwordStrength(''), 0)
    assert.equal(passwordStrength('Ab1!'), 1)
  })

  it('adds a bar for more kinds of characters, or a long password', () => {
    assert.equal(passwordStrength('correcthorsebattery'), 1)
    assert.equal(passwordStrength('Correcthorsebattery'), 2)
    assert.equal(passwordStrength('Correct horse 1'), 4)
    assert.equal(passwordStrength('Correcthorse1'), 3)
    assert.equal(passwordStrength('correcthorsebatterystaple'), 2)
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

describe('Google sign-in', () => {
  const attempt = { state: 'state-1', codeVerifier: 'verifier-1' }

  it('computes the S256 challenge of the RFC 7636 example', async () => {
    assert.equal(
      await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('draws 43 URL-safe characters, never twice the same', () => {
    const value = randomValue()
    assert.match(value, /^[A-Za-z0-9_-]{43}$/)
    assert.notEqual(randomValue(), value)
  })

  it('builds the start address with every parameter the server asks for', () => {
    const url = new URL(googleStartUrl('http://api.test', 'http://web.test/auth/google', 's', 'c'))
    assert.equal(url.pathname, '/auth/google')
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      redirect_uri: 'http://web.test/auth/google',
      state: 's',
      code_challenge: 'c',
      code_challenge_method: 'S256',
    })
  })

  it('maps the documented return errors', () => {
    assert.equal(googleErrorKey('access_denied'), 'googleCancelled')
    assert.equal(googleErrorKey('account_exists'), 'googleAccountExists')
    assert.equal(googleErrorKey('email_not_verified'), 'googleEmailNotVerified')
    assert.equal(googleErrorKey('server_error'), 'server')
    assert.equal(googleErrorKey('anything_new'), 'server')
  })

  it('gives the code and verifier when the state matches', () => {
    const query = new URLSearchParams({ state: 'state-1', code: 'one-time' })
    assert.deepEqual(readGoogleReturn(query, attempt), { code: 'one-time', codeVerifier: 'verifier-1' })
  })

  it('refuses a return that does not belong to this attempt', () => {
    const code = new URLSearchParams({ state: 'state-1', code: 'one-time' })
    assert.deepEqual(readGoogleReturn(code, null), { error: 'googleExpired' })
    assert.deepEqual(readGoogleReturn(new URLSearchParams({ state: 'other', code: 'x' }), attempt), {
      error: 'googleExpired',
    })
    // Even an error is not trusted without the right state.
    assert.deepEqual(readGoogleReturn(new URLSearchParams({ error: 'access_denied' }), attempt), {
      error: 'googleExpired',
    })
    assert.deepEqual(readGoogleReturn(new URLSearchParams({ state: 'state-1' }), attempt), { error: 'googleExpired' })
  })

  it('reports the error of a matching return', () => {
    const query = new URLSearchParams({ state: 'state-1', error: 'access_denied' })
    assert.deepEqual(readGoogleReturn(query, attempt), { error: 'googleCancelled' })
  })

  it('reads back only a complete stored attempt', () => {
    assert.deepEqual(parseAttempt(JSON.stringify(attempt)), attempt)
    assert.equal(parseAttempt(null), null)
    assert.equal(parseAttempt('not json'), null)
    assert.equal(parseAttempt(JSON.stringify({ state: 's' })), null)
    assert.equal(parseAttempt(JSON.stringify({ state: '', codeVerifier: 'v' })), null)
  })
})

describe('safeRedirect', () => {
  it('keeps a path of this site, with its query', () => {
    assert.equal(safeRedirect('/workflows/w1?tab=runs'), '/workflows/w1?tab=runs')
  })

  it('refuses another origin or a protocol-relative address', () => {
    assert.equal(safeRedirect('https://evil.example/'), '/workflows')
    assert.equal(safeRedirect('//evil.example/'), '/workflows')
    assert.equal(safeRedirect('/\\evil.example'), '/workflows')
  })

  it('does not send the user back to a login page', () => {
    assert.equal(safeRedirect('/login?redirect=/'), '/workflows')
    assert.equal(safeRedirect('/register'), '/workflows')
    assert.equal(safeRedirect(undefined), '/workflows')
  })
})
