import { expect, test, type Page } from '@playwright/test'
import { answer, en, expectNoAxeViolation, fr, signIn, useLanguage, workflow, type Answer } from './support.ts'

const githubSubscription = { service: 'github', createdAt: '2026-12-10T08:00:00.000Z' }

async function answerSubscriptions(page: Page, subscriptions: unknown[] = [githubSubscription]) {
  await answer(page, '/subscriptions', { status: 200, json: subscriptions })
}

const tile = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name: new RegExp(name) })

test.beforeEach(({ page }) => signIn(page))

test.describe('services page', () => {
  test('shows a tile per service, with what it can do and its connection', async ({ page }) => {
    await answerSubscriptions(page)
    await page.goto('/services')

    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(3)
    await expect(tile(page, 'GitHub')).toContainText(en.services.badge.connected)
    await expect(tile(page, 'GitHub')).toContainText('Actions: 1 · reactions: 1')
    await expect(tile(page, 'Discord')).toContainText(en.services.badge.toConnect)
    // The clock needs no account: no badge at all.
    await expect(tile(page, 'Clock')).not.toContainText(en.services.badge.toConnect)
    await expectNoAxeViolation(page)

    await tile(page, 'Discord').focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/services/discord')
    await expect(page.getByRole('heading', { level: 1, name: 'Discord' })).toBeVisible()
  })

  test('marks a connection a workflow could not use as expired', async ({ page }) => {
    await answerSubscriptions(page, [githubSubscription, { service: 'discord', createdAt: '2026-12-10T08:00:00.000Z' }])
    const failed = { status: 'failed', startedAt: '2026-12-12T09:00:00.000Z', finishedAt: '2026-12-12T09:00:02.000Z', needsReconnect: 'discord' }
    await answer(page, '/workflows', { status: 200, json: [workflow('w1', 'Bug triage', true, failed)] }, 'GET')
    await page.goto('/services')
    await expect(tile(page, 'Discord')).toContainText(en.services.badge.expired)
    await expect(tile(page, 'GitHub')).toContainText(en.services.badge.connected)
  })

  test('sends the user to the login page when the session has ended', async ({ page }) => {
    await answer(page, '/subscriptions', { status: 401 })
    await page.goto('/services')
    await expect(page).toHaveURL('/login?redirect=%2Fservices')
  })

  test('retries after a network error', async ({ page }) => {
    let reply: Answer = 'offline'
    await answer(page, '/subscriptions', () => reply)
    await page.goto('/services')
    await expect(page.getByRole('alert')).toContainText(en.errors.unreachable.replace('{{host}}', 'localhost:4173'))

    reply = { status: 200, json: [] }
    await page.getByRole('button', { name: en.common.retry }).click()
    await expect(tile(page, 'GitHub')).toBeVisible()
  })

  test('is translated into French', async ({ page }) => {
    await useLanguage(page, 'fr')
    await answerSubscriptions(page)
    await page.goto('/services')
    await expect(page.getByRole('heading', { level: 1, name: fr.pages.services.title })).toBeVisible()
    await expect(tile(page, 'Discord')).toContainText(fr.services.badge.toConnect)
    await expectNoAxeViolation(page)
  })
})

test.describe('service page', () => {
  test('lists the actions and reactions of the service', async ({ page }) => {
    await answerSubscriptions(page)
    await page.goto('/services/github')
    await expect(page.getByRole('heading', { level: 1, name: 'GitHub' })).toBeVisible()
    await expect(page.getByRole('region', { name: en.services.actions, exact: true })).toContainText('A new issue is opened')
    await expect(page.getByRole('region', { name: en.services.reactions })).toContainText('Comment')
    await expect(page.getByText('Connected since')).toBeVisible()
    await expectNoAxeViolation(page)

    await page.getByRole('link', { name: en.services.backToList }).click()
    await expect(page).toHaveURL('/services')
  })

  test('connect opens the provider and asks to come back to the services', async ({ page }) => {
    await answerSubscriptions(page)
    const subscribes = await answer(page, '/subscriptions/discord', {
      status: 200,
      json: { authorizeUrl: 'https://provider.test/authorize?client_id=area' },
    })
    await page.route('https://provider.test/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<title>Provider</title><h1>Authorize AREA</h1>' }),
    )
    await page.goto('/services/discord')

    await page.getByRole('button', { name: 'Connect Discord' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('https://provider.test/authorize?client_id=area')
    expect(subscribes).toHaveLength(1)
    expect(subscribes[0].method()).toBe('POST')
    // The server only sends back to the addresses it allows (ADR-0016): the list, which forwards.
    expect(subscribes[0].postDataJSON()).toEqual({ returnTo: 'http://localhost:4173/services' })
  })

  test('the return from the provider opens the service, announced, with a clean address', async ({ page }) => {
    await answerSubscriptions(page, [githubSubscription, { service: 'discord', createdAt: '2026-12-14T08:00:00.000Z' }])
    await page.goto('/services?service=discord&status=connected')

    await expect(page).toHaveURL('/services/discord')
    await expect(page.getByRole('status').filter({ hasText: 'Discord is connected.' })).toHaveCount(1)
    await expect(page.getByText(en.services.badge.connected, { exact: true })).toBeVisible()
  })

  test('reports a failed return from the provider', async ({ page }) => {
    await answerSubscriptions(page)
    await page.goto('/services?service=discord&status=error')
    await expect(page).toHaveURL('/services/discord')
    await expect(page.getByRole('alert')).toHaveText(en.services.return.error.replace('{{name}}', 'Discord'))
  })

  test('says when the server cannot connect a service', async ({ page }) => {
    await answerSubscriptions(page)
    await answer(page, '/subscriptions/discord', { status: 503 })
    await page.goto('/services/discord')

    const connect = page.getByRole('button', { name: 'Connect Discord' })
    await connect.click()
    await expect(page.getByRole('alert')).toHaveText(`Discord could not be connected. ${en.services.errors.notConfigured}`)
    await expect(connect).not.toHaveAttribute('aria-disabled')
    await expectNoAxeViolation(page)
  })

  test('offers to connect an expired service again', async ({ page }) => {
    await answerSubscriptions(page, [{ service: 'discord', createdAt: '2026-12-10T08:00:00.000Z' }])
    const failed = { status: 'failed', startedAt: '2026-12-12T09:00:00.000Z', finishedAt: null, needsReconnect: 'discord' }
    await answer(page, '/workflows', { status: 200, json: [workflow('w1', 'Bug triage', true, failed)] }, 'GET')
    await page.goto('/services/discord')
    await expect(page.getByRole('button', { name: 'Connect Discord again' })).toBeVisible()
  })

  test('disconnects after confirmation, with the keyboard alone', async ({ page }) => {
    await answerSubscriptions(page)
    const deletes = await answer(page, '/subscriptions/github', { status: 204 })
    await page.goto('/services/github')

    await page.getByRole('button', { name: 'Disconnect GitHub' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: en.services.confirm.yes })).toBeFocused()
    await expect(page.getByText(en.services.confirm.question.replace('{{name}}', 'GitHub'))).toBeVisible()
    await expectNoAxeViolation(page)

    // Cancel first: nothing is sent.
    await page.getByRole('button', { name: en.common.cancel }).click()
    expect(deletes).toHaveLength(0)

    await page.getByRole('button', { name: 'Disconnect GitHub' }).click()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status')).toHaveText('GitHub is disconnected.')
    await expect(page.getByText(en.services.badge.toConnect, { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'GitHub' })).toBeFocused()
    expect(deletes).toHaveLength(1)
    expect(deletes[0].method()).toBe('DELETE')
  })

  test('keeps the service connected when disconnecting fails', async ({ page }) => {
    await answerSubscriptions(page)
    await answer(page, '/subscriptions/github', { status: 500 })
    await page.goto('/services/github')
    await page.getByRole('button', { name: 'Disconnect GitHub' }).click()
    await page.getByRole('button', { name: en.services.confirm.yes }).click()
    await expect(page.getByRole('alert')).toHaveText(`GitHub could not be disconnected. ${en.services.errors.server}`)
    await expect(page.getByText(en.services.badge.connected, { exact: true })).toBeVisible()
  })

  test('says when the service does not exist', async ({ page }) => {
    await page.goto('/services/nope')
    await expect(page.getByRole('alert')).toContainText(en.services.notFound)
  })
})

test.describe('accessibility, dark', () => {
  test.use({ colorScheme: 'dark' })

  for (const path of ['/services', '/services/discord']) {
    test(`${path} has no axe violation`, async ({ page }) => {
      await answerSubscriptions(page)
      await page.goto(path)
      await expect(page.getByRole('status').filter({ hasText: /…$/ })).toHaveCount(0)
      await expectNoAxeViolation(page)
    })
  }
})
