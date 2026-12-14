import { createHash } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { answer, en, expectNoAxeViolation, fr, session, signIn, useLanguage, type Answer } from './support.ts'

// Fills a form with the keyboard alone, starting from the email field; sign-up asks the password twice.
async function typeCredentials(page: Page, email: string, password: string, confirmation?: string) {
  await page.getByLabel(en.auth.email).focus()
  await page.keyboard.type(email)
  await page.keyboard.press('Tab')
  await page.keyboard.type(password)
  if (confirmation !== undefined) {
    await page.keyboard.press('Tab')
    await page.keyboard.type(confirmation)
  }
  await page.keyboard.press('Enter')
}

test.describe('register', () => {
  test('creates an account with the keyboard alone', async ({ page }) => {
    const requests = await answer(page, '/auth/register', { status: 202 })
    await page.goto('/register')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery', 'correct horse battery')

    // Mockup 3: the form makes way for the "check your mailbox" screen, focused at its title.
    const title = page.getByRole('heading', { level: 1, name: en.auth.register.sentTitle })
    await expect(title).toBeFocused()
    await expect(page).toHaveTitle(`${en.auth.register.sentTitle} · AREA`)
    await expect(page.getByText(/ada@example\.com/)).toBeVisible()
    expect(requests).toHaveLength(1)
    expect(requests[0].postDataJSON()).toEqual({ email: 'ada@example.com', password: 'correct horse battery' })
    await expectNoAxeViolation(page)

    await expect(page.getByRole('link', { name: en.auth.register.confirmedLink })).toHaveAttribute('href', '/login')
    // A wrong address: back to the form, with the address kept to fix it.
    await page.getByRole('button', { name: en.auth.register.changeAddress }).click()
    await expect(page.getByLabel(en.auth.email)).toHaveValue('ada@example.com')
  })

  test('shows how strong the new password is', async ({ page }) => {
    await page.goto('/register')
    const password = page.getByLabel(en.auth.password, { exact: false }).first()
    await password.fill('short')
    await expect(page.getByText(en.auth.strength['1'])).toBeVisible()
    await password.fill('Correct horse 1')
    await expect(page.getByText(en.auth.strength['4'])).toBeVisible()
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

    await typeCredentials(page, 'ada@example.com', 'short', 'short')
    const password = page.getByLabel(new RegExp(`^${en.auth.password}`))
    await expect(password).toBeFocused()
    await expect(password).toHaveAccessibleDescription(new RegExp(en.auth.errors.passwordTooShort))

    await password.fill('correct horse battery')
    await page.getByLabel(en.auth.confirmPassword).fill('correct horse')
    await page.getByLabel(en.auth.confirmPassword).press('Enter')
    await expect(page.getByLabel(en.auth.confirmPassword)).toBeFocused()
    await expect(page.getByLabel(en.auth.confirmPassword)).toHaveAccessibleDescription(en.auth.errors.passwordMismatch)
    expect(requests).toHaveLength(0)
    await expectNoAxeViolation(page)
  })

  test('shows the server refusal', async ({ page }) => {
    await answer(page, '/auth/register', { status: 400 })
    await page.goto('/register')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery', 'correct horse battery')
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
      await answer(page, '/auth/login', () => reply)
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

  test('goes back to the page that asked for a login', async ({ page }) => {
    await answer(page, '/auth/login', { status: 200, json: session })
    await answer(page, '/subscriptions', { status: 200, json: [] })
    await page.goto('/services')
    await expect(page).toHaveURL('/login?redirect=%2Fservices')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery')
    await expect(page).toHaveURL('/services')
    await expect(page.getByRole('heading', { level: 1, name: en.pages.services.title })).toBeVisible()
  })

  test('never sends the user to another site after logging in', async ({ page }) => {
    await answer(page, '/auth/login', { status: 200, json: session })
    await page.goto('/login?redirect=https%3A%2F%2Fevil.example%2F')
    await typeCredentials(page, 'ada@example.com', 'correct horse battery')
    await expect(page).toHaveURL('/workflows')
  })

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
    await expect(page.getByRole('button', { name: en.auth.google.signUp })).toBeVisible()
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

test.describe('session', () => {
  test('logs out from the settings and stays logged out', async ({ page }) => {
    await signIn(page)
    const logouts = await answer(page, '/auth/logout', { status: 204 })
    await page.goto('/settings')
    await page.getByRole('button', { name: en.app.logOut }).click()

    await expect(page).toHaveURL('/login')
    expect(logouts[0].headers().authorization).toBe(`Bearer ${session.token}`)
    await page.goto('/workflows')
    await expect(page).toHaveURL('/login?redirect=%2Fworkflows')
  })

  test('sends the user to the login page when the server ends the session', async ({ page }) => {
    await signIn(page)
    await answer(page, '/workflows', { status: 401 }, 'GET')
    await page.goto('/workflows')
    await expect(page).toHaveURL('/login?redirect=%2Fworkflows')
    expect(await page.evaluate(() => localStorage.getItem('area.session'))).toBeNull()
  })

  test('shows the account on the settings page', async ({ page }) => {
    await signIn(page)
    await page.goto('/settings')
    await expect(page.getByRole('heading', { name: 'ada@example.com' })).toBeVisible()
    await expectNoAxeViolation(page)
  })

  test('says which server the login page talks to', async ({ page }) => {
    await answer(page, '/health', { status: 200, json: { status: 'ok' } })
    await page.goto('/login')
    await expect(page.getByText(/^Server: /)).toBeVisible()
  })

  test('points the client at another server, after checking it answers', async ({ page }) => {
    await answer(page, '/health', { status: 200, json: { status: 'ok' } })
    let otherUp = false
    await page.route('https://area.example.com/**', (route) =>
      otherUp ? route.fulfill({ status: 200, json: { status: 'ok' }, headers: { 'access-control-allow-origin': '*' } }) : route.abort('connectionrefused'),
    )
    await page.goto('/login')
    await page.getByRole('button', { name: en.auth.server.change }).click()
    const dialog = page.getByRole('dialog', { name: en.auth.server.dialogTitle })
    const address = dialog.getByLabel(en.auth.server.label)

    await address.fill('area.example.com')
    await dialog.getByRole('button', { name: en.auth.server.save }).click()
    await expect(address).toHaveAccessibleDescription(new RegExp(en.auth.server.invalid))

    await address.fill('https://area.example.com/')
    await dialog.getByRole('button', { name: en.auth.server.save }).click()
    await expect(address).toHaveAccessibleDescription(/does not answer/)
    await expectNoAxeViolation(page)

    otherUp = true
    await dialog.getByRole('button', { name: en.auth.server.save }).click()
    await expect(page.getByText('Server: area.example.com')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('area.serverAddress'))).toBe('https://area.example.com')

    await page.getByRole('button', { name: en.auth.server.change }).click()
    await page.getByRole('button', { name: en.auth.server.useDefault }).click()
    await expect(page.getByText(/^Server: (?!area\.example\.com)/)).toBeVisible()
  })
})

test.describe('forgot password', () => {
  test('is linked from the login page and says plainly that resets are not available yet', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: en.auth.login.forgotLink }).click()
    await expect(page.getByRole('heading', { level: 1, name: en.pages.forgotPassword.title })).toBeVisible()

    await page.getByRole('button', { name: en.auth.forgot.submit }).click()
    await expect(page.getByLabel(en.auth.email)).toHaveAccessibleDescription(en.auth.errors.emailRequired)

    await page.getByLabel(en.auth.email).fill('ada@example.com')
    await page.getByRole('button', { name: en.auth.forgot.submit }).click()
    await expect(page.getByRole('status')).toBeFocused()
    await expect(page.getByRole('heading', { level: 2, name: en.auth.forgot.unavailableTitle })).toBeVisible()
    await expectNoAxeViolation(page)
  })
})
