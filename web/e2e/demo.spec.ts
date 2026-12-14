import { expect, test, type Locator, type Page } from '@playwright/test'
import { about, answer, en, expectNoAxeViolation, run, runStep, session, user, workflow } from './support.ts'

// #240: the demo path from login to a run, with the server played by the test and keeping what it is sent.
type Workflow = ReturnType<typeof workflow>

async function fakeServer(page: Page) {
  const workflows: Workflow[] = []
  const runs: unknown[] = []
  await answer(page, '/auth/login', { status: 200, json: session })
  await answer(page, '/me', { status: 200, json: user })
  await answer(page, '/about.json', { status: 200, json: about })
  await answer(page, '/subscriptions', {
    status: 200,
    json: [
      { service: 'github', createdAt: '2026-12-10T08:00:00.000Z' },
      { service: 'discord', createdAt: '2026-12-10T08:00:00.000Z' },
    ],
  })
  await answer(page, '/workflows', () => ({ status: 200, json: workflows }), 'GET')
  await answer(
    page,
    '/workflows',
    (request) => {
      const { name, enabled, definition } = request.postDataJSON()
      const created = workflow(`w${workflows.length + 1}`, name, enabled, null, definition)
      workflows.push(created)
      return { status: 201, json: created }
    },
    'POST',
  )
  await page.route(
    (url) => /^\/api\/workflows\/w\d+(\/.*)?$/.test(url.pathname),
    (route) => {
      const [, , , id, action] = new URL(route.request().url()).pathname.split('/')
      const found = workflows.find((candidate) => candidate.id === id)
      if (!found) return route.fulfill({ status: 404 })
      if (action === 'runs') return route.fulfill({ json: { runs, nextBefore: null } })
      if (action === 'enable' || action === 'disable') found.enabled = action === 'enable'
      return route.fulfill({ json: found })
    },
  )
  return { workflows, runs }
}

const field = (scope: Locator, name: string) => scope.getByLabel(new RegExp(`^${name}( \\*)?$`))

test('logs in, builds the demo workflow, turns it on and sees its run', async ({ page }) => {
  const server = await fakeServer(page)

  await page.goto('/workflows/new')
  await expect(page).toHaveURL('/login?redirect=%2Fworkflows%2Fnew')
  await page.getByLabel(en.auth.email).fill('ada@example.com')
  await page.getByLabel(en.auth.password).fill('correct horse battery')
  await page.getByLabel(en.auth.password).press('Enter')
  await expect(page).toHaveURL('/workflows/new')

  // Trigger, condition and two reactions: each new step is linked after the previous one.
  for (const name of ['Add trigger: New issue', 'Add a condition', 'Add reaction: Post a message', 'Add reaction: Comment'])
    await page.getByRole('button', { name }).click()
  await page.getByLabel(en.builder.name).fill('Bug triage')
  await page.getByRole('switch', { name: en.builder.enableAfterSave }).click()
  await field(page.locator('#step-trigger'), 'Repo').fill('area/app')
  const condition = page.locator('#step-condition')
  await field(condition, 'Value to test').fill('{{ trigger.title }}')
  await field(condition, 'Comparison').selectOption('contains')
  await field(condition, 'Compared with').fill('critical')
  const post = page.locator('#step-post_message')
  await field(post, 'Channel id').fill('42')
  await post.getByLabel('Insert data into Content').selectOption('trigger.title')
  const comment = page.locator('#step-comment')
  await field(comment, 'Repo').fill('area/app')
  await comment.getByLabel('Insert data into Issue number').selectOption('trigger.number')
  await comment.getByLabel('Insert data into Body').selectOption('post_message.id')
  await page.getByRole('button', { name: en.builder.save.submit }).click()

  await expect(page).toHaveURL('/workflows/w1/edit')
  expect(server.workflows[0].enabled).toBe(false)
  expect(server.workflows[0].definition).toMatchObject({
    condition: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
    then: [{ params: { content: '{{ trigger.title }}' } }, { params: { issue_number: '{{ trigger.number }}', body: '{{ post_message.id }}' } }],
  })

  // Saved off, then turned on from the list.
  await page.getByRole('navigation', { name: en.app.mainNav }).getByRole('link', { name: en.nav.workflows }).click()
  const toggle = page.getByRole('switch', { name: 'Active Bug triage' })
  await expect(toggle).not.toBeChecked()
  await toggle.click()
  await expect(toggle).toBeChecked()
  expect(server.workflows[0].enabled).toBe(true)

  // The engine runs it: the run and its steps show in the history.
  server.runs.push(
    run('r1', 'succeeded', [
      runStep('post_message', 'discord', 'post_message', 'succeeded'),
      runStep('comment', 'github', 'comment', 'succeeded'),
    ]),
  )
  await page.getByRole('link', { name: 'Run history Bug triage' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Runs of Bug triage' })).toBeVisible()
  await page.locator('summary').first().click()
  await expect(page.locator('details').first().getByRole('listitem')).toHaveCount(2)
  await expect(page.locator('details').first()).toContainText(en.status.succeeded)
  await expectNoAxeViolation(page)
})

test('a step the server refuses is pointed out next to it', async ({ page }) => {
  await fakeServer(page)
  await page.addInitScript((value) => localStorage.setItem('area.session', value), JSON.stringify(session))
  await answer(
    page,
    '/workflows',
    { status: 400, json: { statusCode: 400, message: 'Invalid workflow', errors: [{ path: 'definition.then.0.params.channel_id', message: 'Unknown channel' }] } },
    'POST',
  )
  await page.goto('/workflows/new')
  await page.getByRole('button', { name: 'Add trigger: Every N minutes' }).click()
  await page.getByRole('button', { name: 'Add reaction: Post a message' }).click()
  await page.getByLabel(en.builder.name).fill('Ping')
  await field(page.locator('#step-trigger'), 'Every minutes').fill('5')
  const post = page.locator('#step-post_message')
  await field(post, 'Channel id').fill('nope')
  await field(post, 'Content').fill('ping')
  await page.getByRole('button', { name: en.builder.save.submit }).click()

  await expect(field(post, 'Channel id')).toHaveAttribute('aria-invalid', 'true')
  await expect(field(post, 'Channel id')).toHaveAccessibleDescription(/Unknown channel/)
  await expect(page).toHaveURL('/workflows/new')
})
