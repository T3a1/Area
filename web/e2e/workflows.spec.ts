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

const definition = {
  version: 1,
  trigger: { id: 'trigger', service: 'github', action: 'issue_opened', params: {} },
  condition: null,
  then: [{ id: 'notify', service: 'discord', reaction: 'post_message', params: {} }],
  else: [],
}

function workflow(id: string, name: string, enabled: boolean, lastRun: unknown = null) {
  return {
    id,
    name,
    enabled,
    definition,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    lastRun,
  }
}

const triage = workflow('w1', 'Bug triage', true, {
  status: 'failed',
  startedAt: '2026-12-12T09:00:00.000Z',
  finishedAt: '2026-12-12T09:00:02.000Z',
  needsReconnect: 'discord',
})
const digest = workflow('w2', 'Daily digest', false)

function run(id: string, status: string, steps: unknown[] = [], error: string | null = null) {
  return {
    id,
    status,
    branch: 'then',
    startedAt: '2026-12-12T09:00:00.000Z',
    finishedAt: status === 'running' ? null : '2026-12-12T09:00:02.000Z',
    error,
    steps,
  }
}

test.describe('workflow list', () => {
  test('shows each workflow with its state and last run', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] })
    await page.goto('/workflows')

    const items = page.getByRole('main').getByRole('listitem')
    await expect(items).toHaveCount(2)
    const first = page.getByRole('listitem', { name: 'Bug triage' })
    await expect(first.getByRole('switch', { name: 'Active Bug triage' })).toBeChecked()
    await expect(first.getByText(en.runs.status.failed)).toBeVisible()
    await expect(first.getByRole('link', { name: en.workflows.reconnectLink })).toHaveAttribute('href', '/services')
    await expect(first.getByRole('link', { name: 'Run history Bug triage' })).toHaveAttribute('href', '/runs?workflow=w1')

    const second = page.getByRole('listitem', { name: 'Daily digest' })
    await expect(second.getByRole('switch')).not.toBeChecked()
    await expect(second.getByText(en.workflows.neverRan)).toBeVisible()
    await expectNoAxeViolation(page)
  })

  test('turns a workflow off and on with the keyboard alone', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] })
    const disables = await answer(page, '/workflows/w1/disable', { status: 200, json: { ...triage, enabled: false } })
    const enables = await answer(page, '/workflows/w1/enable', { status: 200, json: triage })
    await page.goto('/workflows')

    const toggle = page.getByRole('switch', { name: 'Active Bug triage' })
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).not.toBeChecked()
    await expect(page.getByRole('status')).toHaveText('Bug triage is off.')
    expect(disables).toHaveLength(1)
    expect(disables[0].method()).toBe('POST')

    await page.keyboard.press('Enter')
    await expect(toggle).toBeChecked()
    await expect(page.getByRole('status')).toHaveText('Bug triage is on.')
    await expect(toggle).toBeFocused()
    expect(enables).toHaveLength(1)
  })

  test('puts the switch back when the server refuses', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage] })
    await answer(page, '/workflows/w1/disable', { status: 500 })
    await page.goto('/workflows')

    const toggle = page.getByRole('switch', { name: 'Active Bug triage' })
    await toggle.click()
    await expect(page.getByRole('alert')).toHaveText(
      `Bug triage could not be turned off. ${en.workflows.errors.server}`,
    )
    await expect(toggle).toBeChecked()
    await expectNoAxeViolation(page)
  })

  test('offers to log in when the session has ended', async ({ page }) => {
    await answer(page, '/workflows', { status: 401 })
    await page.goto('/workflows')
    await expect(page.getByRole('alert')).toContainText(en.workflows.errors.signedOut)
    await expect(page.getByRole('alert').getByRole('link', { name: en.app.logIn })).toHaveAttribute('href', '/login')
  })

  test('retries after a network error', async ({ page }) => {
    let reply: Answer = 'offline'
    await answer(page, '/workflows', () => reply)
    await page.goto('/workflows')
    await expect(page.getByRole('alert')).toContainText(en.workflows.errors.network)

    reply = { status: 200, json: [] }
    await page.getByRole('button', { name: en.workflows.retry }).click()
    await expect(page.getByText(en.workflows.empty)).toBeVisible()
    await expect(page.getByRole('link', { name: en.workflows.new })).toHaveAttribute('href', '/workflows/new')
  })
})

test.describe('run history', () => {
  const failedRun = run('r2', 'failed', [{ id: 'notify', status: 'failed', error: 'Discord answered 403' }], 'A step failed')
  const okRun = run('r1', 'succeeded', [{ id: 'notify', status: 'succeeded', error: null }])

  test('shows each run with its steps, with the keyboard alone', async ({ page }) => {
    await answer(page, '/workflows/w1', { status: 200, json: triage })
    const runs = await answer(page, '/workflows/w1/runs', { status: 200, json: [failedRun, okRun] })
    await page.goto('/runs?workflow=w1')

    await expect(page.getByRole('heading', { level: 1, name: 'Runs of Bug triage' })).toBeVisible()
    await expect(page).toHaveTitle('Runs of Bug triage · AREA')
    expect(new URL(runs[0].url()).searchParams.get('limit')).toBe('20')

    const summary = page.locator('summary').first()
    await expect(summary).toContainText(en.runs.status.failed)
    await expect(summary).toContainText(en.runs.branch.then)
    await summary.focus()
    await page.keyboard.press('Enter')

    const details = page.locator('details').first()
    await expect(details.getByText('A step failed')).toBeVisible()
    await expect(details.getByRole('listitem')).toHaveText(/discord · post_message\s*Failed\s*Error: Discord answered 403/)
    await expectNoAxeViolation(page)
  })

  test('loads older runs and moves focus to the first one', async ({ page }) => {
    const firstPage = Array.from({ length: 20 }, (_, index) => run(`r${40 - index}`, 'succeeded'))
    await answer(page, '/workflows/w1', { status: 200, json: triage })
    const runs = await answer(page, '/workflows/w1/runs', (request) =>
      new URL(request.url()).searchParams.get('before')
        ? { status: 200, json: [run('r20', 'failed')] }
        : { status: 200, json: firstPage },
    )
    await page.goto('/runs?workflow=w1')

    const more = page.getByRole('button', { name: en.runs.loadMore })
    await more.focus()
    await page.keyboard.press('Enter')

    await expect(page.locator('details')).toHaveCount(21)
    await expect(page.locator('summary').last()).toBeFocused()
    expect(new URL(runs[1].url()).searchParams.get('before')).toBe('r21')
    await expect(more).toHaveCount(0)
  })

  test('says when the workflow is unknown', async ({ page }) => {
    await answer(page, '/workflows/nope', { status: 404 })
    await answer(page, '/workflows/nope/runs', { status: 404 })
    await page.goto('/runs?workflow=nope')
    await expect(page.getByRole('alert')).toHaveText(en.workflows.errors.notFound)
  })

  test('without a workflow, offers to pick one', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] })
    await page.goto('/runs')
    await page.getByRole('link', { name: 'Daily digest' }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL('/runs?workflow=w2')
  })

  test('is translated into French', async ({ page }) => {
    await useLanguage(page, 'fr')
    await answer(page, '/workflows/w1', { status: 200, json: triage })
    await answer(page, '/workflows/w1/runs', { status: 200, json: [failedRun] })
    await page.goto('/runs?workflow=w1')

    await expect(page.getByRole('heading', { level: 1, name: 'Exécutions de Bug triage' })).toBeVisible()
    await page.locator('summary').first().click()
    await expect(page.locator('details').getByText(fr.runs.status.failed).first()).toBeVisible()
    await expect(page.getByText(fr.runs.steps)).toBeVisible()
    await expectNoAxeViolation(page)
  })
})

test.describe('accessibility, dark', () => {
  test.use({ colorScheme: 'dark' })

  test('the loaded list and an open run have no axe violation', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] })
    await answer(page, '/workflows/w1', { status: 200, json: triage })
    await answer(page, '/workflows/w1/runs', {
      status: 200,
      json: [run('r2', 'failed', [{ id: 'notify', status: 'failed', error: 'Discord answered 403' }], 'A step failed')],
    })
    await page.goto('/workflows')
    await expect(page.getByRole('switch', { name: 'Active Bug triage' })).toBeVisible()
    await expectNoAxeViolation(page)

    await page.goto('/runs?workflow=w1')
    await page.locator('summary').first().click()
    await expect(page.getByText('A step failed')).toBeVisible()
    await expectNoAxeViolation(page)
  })
})
