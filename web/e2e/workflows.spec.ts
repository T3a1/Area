import { expect, test } from '@playwright/test'
import { answer, definition, en, expectNoAxeViolation, fr, run, runStep, signIn, useLanguage, workflow, type Answer } from './support.ts'

const triage = workflow('w1', 'Bug triage', true, {
  status: 'failed',
  startedAt: '2026-12-12T09:00:00.000Z',
  finishedAt: '2026-12-12T09:00:02.000Z',
  needsReconnect: 'discord',
})
const digest = workflow('w2', 'Daily digest', false)
const withOtherwise = workflow('w3', 'Critical only', true, null, {
  ...definition,
  condition: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
  else: [{ id: 'comment', service: 'github', reaction: 'comment', params: { repo: 'area/app', issue_number: '{{ trigger.number }}', body: 'Noted' } }],
})

// GET /workflows/{id}/runs answers one page and the cursor of the next one.
const runPage = (runs: unknown[], nextBefore: string | null = null) => ({ status: 200, json: { runs, nextBefore } })
const failedRun = run('r2', 'failed', [runStep('post_message', 'discord', 'post_message', 'failed', 'Discord answered 403')], 'A step failed')
const okRun = run('r1', 'succeeded', [runStep('post_message', 'discord', 'post_message', 'succeeded')])

test.beforeEach(({ page }) => signIn(page))

test.describe('workflow list', () => {
  test('shows a card per workflow with its route, state and last run', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] }, 'GET')
    await page.goto('/workflows')

    await expect(page.getByText('Workflows: 2 · on: 1')).toBeVisible()
    const first = page.getByRole('listitem', { name: 'Bug triage' })
    await expect(first.getByRole('switch', { name: 'Bug triage on' })).toBeChecked()
    await expect(first).toContainText('GitHub → Discord')
    await expect(first).toContainText(/^.*failed · /)

    const second = page.getByRole('listitem', { name: 'Daily digest' })
    await expect(second.getByRole('switch')).not.toBeChecked()
    await expect(second).toContainText(en.workflows.paused)
    await expect(page.getByRole('main').getByRole('link', { name: en.workflows.new })).toHaveCount(2)
    await expectNoAxeViolation(page)
  })

  test('warns about a workflow that needs a service connected again', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] }, 'GET')
    await page.goto('/workflows')
    await expect(page.getByText('Bug triage failed: connect Discord again.')).toBeVisible()
    await page.getByRole('link', { name: en.workflows.fix }).click()
    await expect(page).toHaveURL('/services/discord')
  })

  test('turns a workflow off and on with the keyboard alone', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] }, 'GET')
    const disables = await answer(page, '/workflows/w1/disable', { status: 200, json: { ...triage, enabled: false } })
    const enables = await answer(page, '/workflows/w1/enable', { status: 200, json: triage })
    await page.goto('/workflows')

    const toggle = page.getByRole('switch', { name: 'Bug triage on' })
    await toggle.focus()
    await page.keyboard.press('Space')
    await expect(toggle).not.toBeChecked()
    await expect(page.getByRole('status').filter({ hasText: 'Bug triage is off.' })).toHaveCount(1)
    expect(disables).toHaveLength(1)
    expect(disables[0].method()).toBe('POST')

    await page.keyboard.press('Enter')
    await expect(toggle).toBeChecked()
    await expect(page.getByRole('status').filter({ hasText: 'Bug triage is on.' })).toHaveCount(1)
    await expect(toggle).toBeFocused()
    expect(enables).toHaveLength(1)
  })

  test('puts the switch back when the server refuses', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage] }, 'GET')
    await answer(page, '/workflows/w1/disable', { status: 500 })
    await page.goto('/workflows')

    const toggle = page.getByRole('switch', { name: 'Bug triage on' })
    await toggle.click()
    await expect(page.getByRole('alert').filter({ hasText: 'could not be turned off' })).toHaveText(`Bug triage could not be turned off. ${en.errors.server}`)
    await expect(toggle).toBeChecked()
  })

  test('shows the empty state, then retries after a network error', async ({ page }) => {
    let reply: Answer = 'offline'
    await answer(page, '/workflows', () => reply, 'GET')
    await page.goto('/workflows')
    // Mockup 15: the ink banner names the server.
    await expect(page.getByRole('alert')).toContainText(en.errors.unreachable.replace('{{host}}', 'localhost:4173'))
    await expectNoAxeViolation(page)

    reply = { status: 200, json: [] }
    await page.getByRole('button', { name: en.common.retry }).click()
    // Mockup 14.
    await expect(page.getByRole('heading', { level: 2, name: en.workflows.empty.title })).toBeVisible()
    await expect(page.getByRole('link', { name: en.workflows.empty.create })).toHaveAttribute('href', '/workflows/new')
    await expect(page.getByRole('link', { name: en.workflows.empty.connect })).toHaveAttribute('href', '/services')
    await expectNoAxeViolation(page)
  })
})

test.describe('workflow page', () => {
  test('says what the workflow does, in plain names, and lists its runs', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage] }, 'GET')
    await answer(page, '/workflows/w1', { status: 200, json: triage }, 'GET')
    const runs = await answer(page, '/workflows/w1/runs', runPage([failedRun, okRun]))
    await page.goto('/workflows')
    await page.getByRole('link', { name: 'Bug triage', exact: true }).click()

    await expect(page).toHaveURL('/workflows/w1')
    await expect(page.getByRole('heading', { level: 1, name: 'Bug triage' })).toBeVisible()
    await expect(page.getByRole('region', { name: en.workflows.detail.if })).toContainText('A new issue is opened · GitHub')
    await expect(page.getByRole('region', { name: en.workflows.detail.then })).toContainText('Post a message · Discord')
    await expect(page.getByRole('region', { name: en.workflows.detail.otherwise })).toHaveCount(0)
    await expect(page.getByRole('link', { name: en.workflows.edit })).toHaveAttribute('href', '/workflows/w1/edit')
    expect(new URL(runs[0].url()).searchParams.get('limit')).toBe('20')

    const history = page.getByRole('region', { name: en.workflows.detail.runs })
    const summary = history.locator('summary').first()
    await expect(summary).toContainText(en.status.failed)
    await summary.focus()
    await page.keyboard.press('Enter')
    await expect(history.locator('details').first()).toContainText('Discord answered 403')
    await expectNoAxeViolation(page)
  })

  test('shows the condition and the "otherwise" reactions', async ({ page }) => {
    await answer(page, '/workflows/w3', { status: 200, json: withOtherwise }, 'GET')
    await answer(page, '/workflows/w3/runs', runPage([]))
    await page.goto('/workflows/w3')
    await expect(page.getByText('Only if the issue title contains « critical »')).toBeVisible()
    await expect(page.getByRole('region', { name: en.workflows.detail.otherwise })).toContainText('Comment on an issue · GitHub')
    await expectNoAxeViolation(page)
  })

  test('loads older runs and moves focus to the first one', async ({ page }) => {
    const firstPage = Array.from({ length: 20 }, (_, index) => run(`r${40 - index}`, 'succeeded'))
    await answer(page, '/workflows/w1', { status: 200, json: triage }, 'GET')
    const runs = await answer(page, '/workflows/w1/runs', (request) =>
      new URL(request.url()).searchParams.get('before') ? runPage([run('r20', 'failed')]) : runPage(firstPage, 'r21'),
    )
    await page.goto('/workflows/w1')

    const more = page.getByRole('button', { name: en.runs.loadMore })
    await more.focus()
    await page.keyboard.press('Enter')

    await expect(page.locator('details')).toHaveCount(21)
    await expect(page.locator('summary').last()).toBeFocused()
    expect(new URL(runs[1].url()).searchParams.get('before')).toBe('r21')
    await expect(more).toHaveCount(0)
  })

  test('turns the workflow off from its page', async ({ page }) => {
    await answer(page, '/workflows/w1', { status: 200, json: triage }, 'GET')
    await answer(page, '/workflows/w1/runs', runPage([]))
    const disables = await answer(page, '/workflows/w1/disable', { status: 200, json: { ...triage, enabled: false } })
    await page.goto('/workflows/w1')
    await page.getByRole('switch', { name: 'Bug triage on' }).click()
    await expect(page.getByText(en.workflows.paused, { exact: false }).first()).toBeVisible()
    expect(disables).toHaveLength(1)
  })

  test('deletes the workflow after confirmation', async ({ page }) => {
    await answer(page, '/workflows/w1/runs', runPage([]))
    const deletes = await answer(page, '/workflows/w1', { status: 204 }, 'DELETE')
    await answer(page, '/workflows/w1', { status: 200, json: triage }, 'GET')
    await page.goto('/workflows/w1')

    await page.getByRole('button', { name: en.workflows.delete.button }).click()
    const confirm = page.getByRole('button', { name: en.workflows.delete.yes })
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL('/workflows')
    expect(deletes).toHaveLength(1)
  })

  test('says when the workflow does not exist', async ({ page }) => {
    await answer(page, '/workflows/nope', { status: 404 }, 'GET')
    await page.goto('/workflows/nope')
    await expect(page.getByRole('alert')).toContainText(en.errors.notFound)
  })
})

test.describe('history', () => {
  test('puts the runs of every workflow together and filters them', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest] }, 'GET')
    await answer(page, '/workflows/w1/runs', runPage([failedRun]))
    await answer(page, '/workflows/w2/runs', runPage([okRun]))
    await page.goto('/runs')

    await expect(page.getByRole('heading', { level: 1, name: en.pages.runs.title })).toBeVisible()
    const list = page.getByRole('list', { name: en.runs.list })
    await expect(list.locator('summary')).toHaveCount(2)
    await expect(list).toContainText('Bug triage')
    await expect(list).toContainText('Daily digest')
    await expectNoAxeViolation(page)

    const failed = page.getByRole('button', { name: en.runs.filters.failed })
    await failed.click()
    await expect(failed).toHaveAttribute('aria-pressed', 'true')
    await expect(list.locator('summary')).toHaveCount(1)
    await expect(list).toContainText('Bug triage')

    await list.locator('summary').first().click()
    await expect(list.locator('details').first()).toContainText('Discord answered 403')
  })

  test('says when nothing ran yet', async ({ page }) => {
    await page.goto('/runs')
    await expect(page.getByText(en.runs.none)).toBeVisible()
  })

  test('is translated into French', async ({ page }) => {
    await useLanguage(page, 'fr')
    await answer(page, '/workflows', { status: 200, json: [triage] }, 'GET')
    await answer(page, '/workflows/w1/runs', runPage([failedRun]))
    await page.goto('/runs')
    await expect(page.getByRole('heading', { level: 1, name: fr.pages.runs.title })).toBeVisible()
    await page.locator('summary').first().click()
    await expect(page.locator('details').getByText(fr.status.failed).first()).toBeVisible()
    await expectNoAxeViolation(page)
  })
})

test.describe('accessibility, dark', () => {
  test.use({ colorScheme: 'dark' })

  test('the list, a workflow and the history have no axe violation', async ({ page }) => {
    await answer(page, '/workflows', { status: 200, json: [triage, digest, withOtherwise] }, 'GET')
    await answer(page, '/workflows/w3', { status: 200, json: withOtherwise }, 'GET')
    for (const id of ['w1', 'w2', 'w3']) await answer(page, `/workflows/${id}/runs`, runPage([failedRun]))
    await page.goto('/workflows')
    await expect(page.getByRole('switch', { name: 'Bug triage on' })).toBeVisible()
    await expectNoAxeViolation(page)

    await page.goto('/workflows/w3')
    await page.locator('summary').first().click()
    await expect(page.getByRole('code').filter({ hasText: 'A step failed' })).toBeVisible()
    await expectNoAxeViolation(page)

    await page.goto('/runs')
    await expect(page.locator('summary')).toHaveCount(3)
    await expectNoAxeViolation(page)
  })
})
