import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page, type Request } from '@playwright/test'

const en = JSON.parse(readFileSync(new URL('../src/i18n/locales/en.json', import.meta.url), 'utf8'))
const fr = JSON.parse(readFileSync(new URL('../src/i18n/locales/fr.json', import.meta.url), 'utf8'))

// The server is not running in these tests: each one answers the routes itself.
type Answer = { status: number; json?: unknown } | 'offline'

async function answer(page: Page, path: string, reply: Answer | ((request: Request) => Answer)): Promise<Request[]> {
  const requests: Request[] = []
  await page.route(
    (url) => url.pathname === `/api${path}`,
    (route) => {
      requests.push(route.request())
      const value = typeof reply === 'function' ? reply(route.request()) : reply
      return value === 'offline' ? route.abort('connectionrefused') : route.fulfill(value)
    },
  )
  return requests
}

async function useLanguage(page: Page, language: string) {
  await page.addInitScript((code) => localStorage.setItem('area.language', code), language)
}

const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function expectNoAxeViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
  expect(results.violations).toEqual([])
}

function service(name: string, displayName: string) {
  return { name, display_name: displayName, icon_url: `/static/services/${name}.png`, actions: [], reactions: [] }
}

const about = {
  client: { host: '127.0.0.1' },
  server: { current_time: 1796810400, services: [service('github', 'GitHub'), service('discord', 'Discord')] },
}

const githubSubscription = { service: 'github', createdAt: '2026-12-10T08:00:00.000Z' }

async function answerList(page: Page, subscriptions: unknown[] = [githubSubscription]) {
  await answer(page, '/about.json', { status: 200, json: about })
  await answer(page, '/subscriptions', { status: 200, json: subscriptions })
}

test.describe('services page', () => {
  test('lists each service with its connection status', async ({ page }) => {
    await answerList(page)
    await page.goto('/services')

    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    const github = page.getByRole('listitem', { name: 'GitHub' })
    await expect(github).toContainText(en.services.connectedSince)
    await expect(github.getByRole('button', { name: 'Disconnect GitHub' })).toBeVisible()

    const discord = page.getByRole('listitem', { name: 'Discord' })
    await expect(discord).toContainText(en.services.notConnected)
    await expect(discord.getByRole('button', { name: 'Connect Discord' })).toBeVisible()
    await expect(discord.locator('img')).toHaveAttribute('src', '/api/static/services/discord.png')
    await expectNoAxeViolation(page)
  })

  test('connect opens the provider and asks to come back to this page', async ({ page }) => {
    await answerList(page)
    const subscribes = await answer(page, '/subscriptions/discord', {
      status: 200,
      json: { authorizeUrl: 'https://provider.test/authorize?client_id=area' },
    })
    await page.route('https://provider.test/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Provider</title><h1>Authorize AREA</h1>' }),
    )
    await page.goto('/services')

    await page.getByRole('button', { name: 'Connect Discord' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('https://provider.test/authorize?client_id=area')
    expect(subscribes).toHaveLength(1)
    expect(subscribes[0].method()).toBe('POST')
    expect(subscribes[0].postDataJSON()).toEqual({ returnTo: 'http://localhost:4173/services' })
  })

  test('announces a successful return from the provider and cleans the address', async ({ page }) => {
    await answerList(page, [githubSubscription, { service: 'discord', createdAt: '2026-12-14T08:00:00.000Z' }])
    await page.goto('/services?service=discord&status=connected')

    await expect(page.getByRole('status')).toHaveText('Discord is connected.')
    await expect(page.getByRole('listitem', { name: 'Discord' })).toContainText(en.services.connectedSince)
    await expect(page).toHaveURL('/services')
  })

  test('reports a failed return from the provider', async ({ page }) => {
    await answerList(page)
    await page.goto('/services?service=discord&status=error')

    await expect(page.getByRole('alert')).toHaveText(en.services.return.error.replace('{{name}}', 'Discord'))
    await expect(page.getByRole('listitem', { name: 'Discord' })).toContainText(en.services.notConnected)
  })

  test('says when the server cannot connect a service', async ({ page }) => {
    await answerList(page)
    await answer(page, '/subscriptions/discord', { status: 503 })
    await page.goto('/services')

    const connect = page.getByRole('button', { name: 'Connect Discord' })
    await connect.click()
    await expect(page.getByRole('alert')).toHaveText(
      `Discord could not be connected. ${en.services.errors.notConfigured}`,
    )
    await expect(connect).not.toHaveAttribute('aria-disabled')
    await expectNoAxeViolation(page)
  })

  test('disconnects after confirmation, with the keyboard alone', async ({ page }) => {
    await answerList(page)
    const deletes = await answer(page, '/subscriptions/github', { status: 204 })
    await page.goto('/services')

    const github = page.getByRole('listitem', { name: 'GitHub' })
    await github.getByRole('button', { name: 'Disconnect GitHub' }).focus()
    await page.keyboard.press('Enter')

    // Cancel first: nothing is sent and focus comes back.
    const cancel = github.getByRole('button', { name: en.services.confirm.cancel })
    await expect(github.getByRole('button', { name: en.services.confirm.yes })).toBeFocused()
    await cancel.focus()
    await page.keyboard.press('Enter')
    await expect(github.getByRole('button', { name: 'Disconnect GitHub' })).toBeFocused()
    expect(deletes).toHaveLength(0)

    await page.keyboard.press('Enter')
    await expect(github.getByRole('group')).toContainText(en.services.confirm.question.replace('{{name}}', 'GitHub'))
    await expectNoAxeViolation(page)
    await page.keyboard.press('Enter')

    await expect(page.getByRole('status')).toHaveText('GitHub is disconnected.')
    await expect(github).toContainText(en.services.notConnected)
    await expect(github.getByRole('button', { name: 'Connect GitHub' })).toBeFocused()
    expect(deletes).toHaveLength(1)
    expect(deletes[0].method()).toBe('DELETE')
  })

  test('keeps the service connected when disconnecting fails', async ({ page }) => {
    await answerList(page)
    await answer(page, '/subscriptions/github', { status: 500 })
    await page.goto('/services')

    const github = page.getByRole('listitem', { name: 'GitHub' })
    await github.getByRole('button', { name: 'Disconnect GitHub' }).click()
    await github.getByRole('button', { name: en.services.confirm.yes }).click()
    await expect(page.getByRole('alert')).toHaveText(`GitHub could not be disconnected. ${en.services.errors.server}`)
    await expect(github).toContainText(en.services.connectedSince)
  })

  test('offers to log in when the session has ended', async ({ page }) => {
    await answer(page, '/about.json', { status: 200, json: about })
    await answer(page, '/subscriptions', { status: 401 })
    await page.goto('/services')
    await expect(page.getByRole('alert')).toContainText(en.services.errors.signedOut)
    await expect(page.getByRole('alert').getByRole('link', { name: en.app.logIn })).toHaveAttribute('href', '/login')
  })

  test('retries after a network error', async ({ page }) => {
    let reply: Answer = 'offline'
    await answer(page, '/about.json', { status: 200, json: about })
    await answer(page, '/subscriptions', () => reply)
    await page.goto('/services')
    await expect(page.getByRole('alert')).toContainText(en.services.errors.network)

    reply = { status: 200, json: [] }
    await page.getByRole('button', { name: en.services.retry }).click()
    await expect(page.getByRole('button', { name: 'Connect GitHub' })).toBeVisible()
  })

  test('is translated into French', async ({ page }) => {
    await useLanguage(page, 'fr')
    await answerList(page)
    await page.goto('/services')

    await expect(page.getByRole('heading', { level: 1, name: fr.pages.services.title })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Déconnecter GitHub' })).toBeVisible()
    await expect(page.getByRole('listitem', { name: 'Discord' })).toContainText(fr.services.notConnected)
    await expectNoAxeViolation(page)
  })
})

test.describe('accessibility, dark', () => {
  test.use({ colorScheme: 'dark' })

  test('the services page has no axe violation', async ({ page }) => {
    await answerList(page)
    await page.goto('/services')
    await expect(page.getByRole('button', { name: 'Connect Discord' })).toBeVisible()
    await expectNoAxeViolation(page)
  })
})
