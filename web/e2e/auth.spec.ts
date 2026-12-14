import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'

const en = JSON.parse(readFileSync(new URL('../src/i18n/locales/en.json', import.meta.url), 'utf8'))
const fr = JSON.parse(readFileSync(new URL('../src/i18n/locales/fr.json', import.meta.url), 'utf8'))

// The server is not running in these tests: each one answers the auth routes itself.
type Answer = { status: number; json?: unknown } | 'offline'

async function answer(page: Page, path: string, reply: Answer): Promise<Request[]> {
  const requests: Request[] = []
  await page.route(`**${path}`, (route) => {
    requests.push(route.request())
    return reply === 'offline' ? route.abort('connectionrefused') : route.fulfill(reply)
  })
  return requests
}

async function useLanguage(page: Page, language: string) {
  await page.addInitScript((code) => localStorage.setItem('area.language', code), language)
}

// Fills a form with the keyboard alone, starting from the email field.
async function typeCredentials(page: Page, email: string, password: string) {
  await page.getByLabel(en.auth.email).focus()
  await page.keyboard.type(email)
  await page.keyboard.press('Tab')
  await page.keyboard.type(password)
  await page.keyboard.press('Enter')
}

const session = { token: 'session-token', expiresAt: '2099-01-01T00:00:00.000Z' }
const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function expectNoAxeViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
  expect(results.violations).toEqual([])
}

test.describe('register', () => {
  test('creates an account with the keyboard alone', async ({ page }) => {
    const requests = await answer(page, '/auth/register', { status: 202 })
    await page.goto('/register')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery')

    const sent = page.getByRole('heading', { level: 2, name: en.auth.register.sentTitle })
    await expect(sent).toBeFocused()
    await expect(page.getByText('If ada@example.com does not have an account yet')).toBeVisible()
    expect(requests).toHaveLength(1)
    expect(requests[0].postDataJSON()).toEqual({ email: 'ada@example.com', password: 'correct horse battery' })
    await expectNoAxeViolation(page)
  })

  test('checks the fields before sending', async ({ page }) => {
    const requests = await answer(page, '/auth/register', { status: 202 })
    await page.goto('/register')
    await page.getByLabel(en.auth.email).focus()
    await page.keyboard.press('Enter')

    const email = page.getByLabel(en.auth.email)
    await expect(email).toBeFocused()
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(email).toHaveAccessibleDescription(en.auth.errors.emailRequired)

    await typeCredentials(page, 'ada@example.com', 'short')
    const password = page.getByLabel(en.auth.password)
    await expect(password).toBeFocused()
    await expect(password).toHaveAccessibleDescription(`${en.auth.passwordHint} ${en.auth.errors.passwordTooShort}`)
    expect(requests).toHaveLength(0)
    await expectNoAxeViolation(page)
  })

  test('shows the server refusal', async ({ page }) => {
    await answer(page, '/auth/register', { status: 400 })
    await page.goto('/register')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery')
    await expect(page.locator('form').getByRole('alert')).toHaveText(en.auth.errors.invalidRequest)
  })
})

test.describe('confirm', () => {
  test('activates the account from the mail link with the keyboard alone', async ({ page }) => {
    const requests = await answer(page, '/auth/confirm', { status: 204 })
    await page.goto('/confirm?token=mail-token')
    // Nothing is sent before the user asks: a mail scanner opening the link must not use the token.
    expect(requests).toHaveLength(0)

    await page.getByRole('button', { name: en.auth.confirm.submit }).focus()
    await page.keyboard.press('Enter')

    await expect(page.getByRole('status')).toBeFocused()
    await expect(page.getByRole('heading', { level: 2, name: en.auth.confirm.doneTitle })).toBeVisible()
    expect(requests[0].postDataJSON()).toEqual({ token: 'mail-token' })
    await page.keyboard.press('Tab')
    await expect(page.getByRole('main').getByRole('link', { name: en.auth.confirm.logInLink })).toBeFocused()
    await expectNoAxeViolation(page)
  })

  test('explains an expired or used link', async ({ page }) => {
    await answer(page, '/auth/confirm', { status: 400 })
    await page.goto('/confirm?token=used')
    await page.getByRole('button', { name: en.auth.confirm.submit }).click()

    await expect(page.getByRole('alert')).toHaveText(en.auth.errors.tokenInvalid)
    await expect(page.getByRole('alert')).toBeFocused()
    await expect(page.getByRole('button', { name: en.auth.confirm.submit })).toHaveCount(0)
    await expect(page.getByRole('link', { name: en.auth.confirm.registerLink })).toHaveAttribute('href', '/register')
    await expectNoAxeViolation(page)
  })

  test('explains a link without token', async ({ page }) => {
    await page.goto('/confirm')
    await expect(page.getByRole('alert')).toHaveText(en.auth.errors.tokenMissing)
  })
})

test.describe('login', () => {
  test('logs in with the keyboard alone and sends the token afterwards', async ({ page }) => {
    const requests = await answer(page, '/auth/login', { status: 200, json: session })
    await page.goto('/login')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery')

    await expect(page).toHaveURL('/workflows')
    expect(requests[0].postDataJSON()).toEqual({ email: 'ada@example.com', password: 'correct horse battery' })
    expect(requests[0].headers().authorization).toBeUndefined()

    // Any later call goes through the same client, which adds the session.
    const confirms = await answer(page, '/auth/confirm', { status: 204 })
    await page.goto('/confirm?token=t')
    await page.getByRole('button', { name: en.auth.confirm.submit }).click()
    await expect(page.getByRole('status')).toBeVisible()
    expect(confirms[0].headers().authorization).toBe(`Bearer ${session.token}`)
  })

  for (const [language, locale] of [['en', en], ['fr', fr]] as const) {
    test(`shows the server errors translated, in ${language}`, async ({ page }) => {
      await useLanguage(page, language)
      let reply: Answer = { status: 401 }
      await page.route('**/auth/login', (route) => (reply === 'offline' ? route.abort() : route.fulfill(reply)))
      await page.goto('/login')

      const submit = async () => {
        await page.getByLabel(locale.auth.email).fill('ada@example.com')
        await page.getByLabel(locale.auth.password).fill('correct horse battery')
        await page.getByLabel(locale.auth.password).press('Enter')
      }
      // The Google button below the form has its own alert.
      const alert = page.locator('form').getByRole('alert')

      await submit()
      await expect(alert).toHaveText(locale.auth.errors.wrongCredentials)
      await expect(alert).toBeFocused()
      await expectNoAxeViolation(page)

      reply = { status: 403 }
      await submit()
      await expect(alert).toHaveText(locale.auth.errors.notConfirmed)

      reply = 'offline'
      await submit()
      await expect(alert).toHaveText(locale.auth.errors.network)

      reply = { status: 500 }
      await submit()
      await expect(alert).toHaveText(locale.auth.errors.server)
      await expect(page).toHaveURL('/login')
    })
  }

  test('links to the register page', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: en.auth.login.registerLink }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: en.pages.register.title })).toBeVisible()
  })
})

test.describe('Google sign-in', () => {
  // Plays the server and Google: GET /auth/google sends the browser straight back with `back(state)`.
  async function fakeGoogle(page: Page, back: (state: string) => string): Promise<URL[]> {
    const starts: URL[] = []
    await page.route(
      (url) => url.pathname.endsWith('/auth/google') && url.searchParams.has('code_challenge'),
      (route) => {
        const url = new URL(route.request().url())
        starts.push(url)
        return route.fulfill({ status: 302, headers: { location: `/auth/google?${back(url.searchParams.get('state')!)}` } })
      },
    )
    return starts
  }

  test('logs in with the keyboard alone', async ({ page }) => {
    const starts = await fakeGoogle(page, (state) => `state=${state}&code=one-time`)
    const sessions = await answer(page, '/auth/google/session', { status: 200, json: session })
    await page.goto('/login')
    await page.getByRole('button', { name: en.auth.google.start }).focus()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL('/workflows')
    const start = starts[0].searchParams
    expect(start.get('redirect_uri')).toBe(new URL('/auth/google', page.url()).href)
    expect(start.get('code_challenge_method')).toBe('S256')
    const { code, codeVerifier } = sessions[0].postDataJSON()
    expect(code).toBe('one-time')
    // The server can only trade the code if the verifier matches the challenge sent at the start.
    expect(createHash('sha256').update(codeVerifier).digest('base64url')).toBe(start.get('code_challenge'))
  })

  test('is offered on the register page too', async ({ page }) => {
    await page.goto('/register')
    await expect(page.getByRole('button', { name: en.auth.google.start })).toBeVisible()
    await expectNoAxeViolation(page)
  })

  for (const [language, locale] of [['en', en], ['fr', fr]] as const) {
    test(`explains a cancelled sign-in, in ${language}`, async ({ page }) => {
      await useLanguage(page, language)
      await fakeGoogle(page, (state) => `state=${state}&error=access_denied`)
      const sessions = await answer(page, '/auth/google/session', { status: 200, json: session })
      await page.goto('/login')
      await page.getByRole('button', { name: locale.auth.google.start }).click()

      const alert = page.getByRole('alert')
      await expect(alert).toHaveText(locale.auth.errors.googleCancelled)
      await expect(alert).toBeFocused()
      await expect(page).toHaveURL('/auth/google')
      await expect(page.getByRole('link', { name: locale.auth.google.backLink })).toHaveAttribute('href', '/login')
      expect(sessions).toHaveLength(0)
      await expectNoAxeViolation(page)
    })
  }

  test('refuses a return it did not start', async ({ page }) => {
    const sessions = await answer(page, '/auth/google/session', { status: 200, json: session })
    await page.goto('/auth/google?state=forged&code=stolen')

    await expect(page.getByRole('alert')).toHaveText(en.auth.errors.googleExpired)
    // The code leaves the address bar even when it is refused.
    await expect(page).toHaveURL('/auth/google')
    expect(sessions).toHaveLength(0)
  })

  test('explains a code the server no longer accepts', async ({ page }) => {
    await fakeGoogle(page, (state) => `state=${state}&code=expired`)
    await answer(page, '/auth/google/session', { status: 400 })
    await page.goto('/login')
    await page.getByRole('button', { name: en.auth.google.start }).click()

    await expect(page.getByRole('alert')).toHaveText(en.auth.errors.googleExpired)
  })
})
