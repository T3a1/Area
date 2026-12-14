import { expect, test, type Locator, type Page } from '@playwright/test'
import { about, answer, en, expectNoAxeViolation, fr, signIn, useLanguage, workflow } from './support.ts'

// The settings row of a reaction in step 3.
const row = (page: Page, id: string) => page.locator(`#step-${id}`)
const branch = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const dialog = (page: Page) => page.getByRole('dialog', { name: en.builder.reactions.dialogTitle })

// A field by its label; a required field's label ends with a "*".
const field = (scope: Locator | Page, name: string) => scope.getByLabel(new RegExp(`^${name.replace(/[{}.]/g, '\\$&')}( \\*)?$`))

// Step 1, then step 2: the trigger with its repo, and optionally the demo condition.
async function pickTrigger(page: Page, withCondition = true) {
  await page.getByRole('button', { name: 'GitHub' }).click()
  await page.getByRole('button', { name: /^New issue/ }).click()
  await field(page, 'Repo').fill('area/app')
  if (withCondition) {
    await page.getByRole('button', { name: en.builder.condition.add }).click()
    await field(page, en.builder.condition.left).selectOption('{{ trigger.title }}')
    await field(page, en.builder.condition.operatorLabel).selectOption('contains')
    await field(page, en.builder.condition.right).fill('critical')
  }
  await page.getByRole('button', { name: en.builder.next }).click()
}

async function addReaction(page: Page, branchName: string, name: string) {
  await branch(page, branchName).getByRole('button', { name: en.builder.reactions.add }).click()
  await dialog(page).getByRole('button', { name: new RegExp(`^${name}`) }).click()
}

// The demo workflow (#84, #239, #240): a trigger, a condition, two reactions, and one when the condition is false.
async function buildDemo(page: Page) {
  await pickTrigger(page)
  await field(page, en.builder.name).fill('Bug triage')
  await addReaction(page, 'Then', 'Post a message · Discord')
  const post = row(page, 'post_message')
  await field(post, 'Channel id').fill('42')
  await field(post, 'Content').fill('Bug: ')
  await post.getByLabel('Insert data into Content').selectOption('trigger.title')
  await addReaction(page, 'Then', 'Comment · GitHub')
  const comment = row(page, 'comment')
  await field(comment, 'Repo').fill('area/app')
  await comment.getByLabel('Insert data into Issue number').selectOption('trigger.number')
  await field(comment, 'Body').fill('Posted to Discord as {{ post_message.id }}')
  await addReaction(page, 'Otherwise', 'Comment · GitHub')
  const otherwise = row(page, 'comment_2')
  await field(otherwise, 'Repo').fill('area/app')
  await field(otherwise, 'Issue number').fill('{{ trigger.number }}')
  await field(otherwise, 'Body').fill('Not critical')
}

const demoDefinition = {
  version: 1,
  trigger: { id: 'trigger', service: 'github', action: 'new_issue', params: { repo: 'area/app' } },
  condition: { left: '{{ trigger.title }}', operator: 'contains', right: 'critical' },
  then: [
    { id: 'post_message', service: 'discord', reaction: 'post_message', params: { channel_id: '42', content: 'Bug: {{ trigger.title }}' } },
    {
      id: 'comment',
      service: 'github',
      reaction: 'comment',
      params: { repo: 'area/app', issue_number: '{{ trigger.number }}', body: 'Posted to Discord as {{ post_message.id }}' },
    },
  ],
  else: [{ id: 'comment_2', service: 'github', reaction: 'comment', params: { repo: 'area/app', issue_number: '{{ trigger.number }}', body: 'Not critical' } }],
}

test.beforeEach(({ page }) => signIn(page))

test.describe('step 1: the trigger', () => {
  test('offers the services that can start a workflow, then their actions', async ({ page }) => {
    await page.goto('/workflows/new')
    await expect(page.getByText('1/3')).toBeVisible()
    const services = page.getByRole('group', { name: en.builder.trigger.services })
    // Discord has no action: it cannot start a workflow.
    await expect(services.getByRole('button')).toHaveText([/GitHub/, /Clock/])

    await services.getByRole('button', { name: 'GitHub' }).focus()
    await page.keyboard.press('Enter')
    await expect(services.getByRole('button', { name: 'GitHub' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('heading', { level: 2, name: 'Actions of GitHub' })).toBeVisible()
    await expectNoAxeViolation(page)

    await page.getByRole('button', { name: /^New issue/ }).focus()
    await page.keyboard.press('Enter')
    // Each step starts at its title, as a new page would.
    await expect(page.getByRole('heading', { level: 1, name: en.builder.steps.settings })).toBeFocused()
    await expect(page.getByText('GitHub · New issue')).toBeVisible()
  })

  test('leaves the flow from the close button', async ({ page }) => {
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: en.builder.leave }).click()
    await expect(page).toHaveURL('/workflows')
  })

  test('explains a failed catalogue load and retries', async ({ page }) => {
    let fail = true
    await answer(page, '/about.json', () => (fail ? { status: 500 } : { status: 200, json: about }))
    await page.goto('/workflows/new')
    await expect(page.getByRole('alert')).toContainText(en.builder.loadError)
    fail = false
    await page.getByRole('button', { name: en.common.retry }).click()
    await expect(page.getByRole('heading', { level: 1, name: en.builder.steps.trigger })).toBeVisible()
  })
})

test.describe('step 2: settings and condition (#239)', () => {
  test('generates the trigger form from about.json and refuses it empty', async ({ page }) => {
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: 'GitHub' }).click()
    await page.getByRole('button', { name: /^New issue/ }).click()

    const repo = field(page, 'Repo')
    await expect(repo).toHaveAttribute('aria-required', 'true')
    await page.getByRole('button', { name: en.builder.next }).click()
    await expect(repo).toBeFocused()
    await expect(repo).toHaveAttribute('aria-invalid', 'true')
    await expect(repo).toHaveAccessibleDescription(/Fill in this field/)
    await expect(page.getByText('2/3')).toBeVisible()
    await expectNoAxeViolation(page)

    // Fixing the field clears its error at once.
    await repo.fill('area/app')
    await expect(repo).not.toHaveAttribute('aria-invalid')
  })

  test('the condition reads the trigger output, and needs its value', async ({ page }) => {
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: 'GitHub' }).click()
    await page.getByRole('button', { name: /^New issue/ }).click()
    await field(page, 'Repo').fill('area/app')
    await page.getByRole('button', { name: en.builder.condition.add }).click()

    const left = field(page, en.builder.condition.left)
    await expect(left.locator('option')).toHaveText([en.builder.params.choose, 'Issue number', 'Issue title', 'Issue page'])
    await page.getByRole('button', { name: en.builder.next }).click()
    await expect(left).toBeFocused()
    await expect(left).toHaveAccessibleDescription(en.builder.problems.conditionUnset)

    // "exists" has nothing to compare with.
    await left.selectOption('{{ trigger.title }}')
    await field(page, en.builder.condition.operatorLabel).selectOption('exists')
    await expect(field(page, en.builder.condition.right)).toHaveCount(0)
    await expectNoAxeViolation(page)

    await page.getByRole('button', { name: en.builder.condition.remove }).click()
    await expect(left).toHaveCount(0)
  })

  test('changes the trigger, going back to step 1', async ({ page }) => {
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: 'GitHub' }).click()
    await page.getByRole('button', { name: /^New issue/ }).click()
    await page.getByRole('button', { name: en.builder.trigger.change }).click()
    await expect(page.getByRole('heading', { level: 1, name: en.builder.steps.trigger })).toBeFocused()
    await page.getByRole('button', { name: 'Clock' }).click()
    await page.getByRole('button', { name: /^Every N minutes/ }).click()
    await expect(page.getByText('Clock · Every N minutes')).toBeVisible()
  })
})

test.describe('step 3: reactions and saving (#84)', () => {
  test('picks reactions in a dialog, by search, and marks the services to connect', async ({ page }) => {
    await answer(page, '/subscriptions', { status: 200, json: [{ service: 'github', createdAt: '2026-12-10T08:00:00.000Z' }] })
    await page.goto('/workflows/new')
    await pickTrigger(page, false)
    await expect(page.getByRole('heading', { level: 1, name: en.builder.steps.reactions })).toBeFocused()
    // Without a condition there is no "otherwise".
    await expect(branch(page, 'Otherwise')).toHaveCount(0)

    await branch(page, 'Then').getByRole('button', { name: en.builder.reactions.add }).click()
    await expect(dialog(page)).toBeVisible()
    await expect(dialog(page).getByRole('button', { name: /^Post a message · Discord/ })).toContainText(en.services.badge.toConnect)
    await expectNoAxeViolation(page)
    await dialog(page).getByLabel(en.builder.reactions.search).fill('comment')
    await expect(dialog(page).getByRole('listitem')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(branch(page, 'Then').getByRole('button', { name: en.builder.reactions.add })).toBeFocused()

    await addReaction(page, 'Then', 'Post a message · Discord')
    // The new reaction opens on its settings, ready to fill in.
    const toggle = row(page, 'post_message').getByRole('button', { expanded: true })
    await expect(toggle).toBeFocused()
    await expect(field(row(page, 'post_message'), 'Channel id')).toBeVisible()
    await toggle.click()
    await expect(field(row(page, 'post_message'), 'Channel id')).toBeHidden()

    await row(page, 'post_message').getByRole('button', { name: 'Remove Post a message · Discord' }).click()
    await expect(row(page, 'post_message')).toHaveCount(0)
  })

  test('lists everything to fix before saving', async ({ page }) => {
    const creates = await answer(page, '/workflows', { status: 201, json: {} }, 'POST')
    await page.goto('/workflows/new')
    await pickTrigger(page, false)
    await page.getByRole('button', { name: en.builder.save.create }).click()

    const summary = page.getByRole('alert').filter({ hasText: en.builder.save.failed })
    await expect(summary).toBeFocused()
    await expect(summary).toContainText(en.builder.problems.noName)
    await expect(summary).toContainText(en.builder.problems.noReaction)
    await expect(field(page, en.builder.name)).toHaveAccessibleDescription(en.builder.problems.noName)

    await addReaction(page, 'Then', 'Post a message · Discord')
    await page.getByRole('button', { name: en.builder.save.create }).click()
    await expect(summary).toContainText('Post a message · Discord: some settings are missing or wrong.')
    await expect(row(page, 'post_message')).toContainText(en.builder.reactions.errors.replace('{{count}}', '2'))
    expect(creates).toHaveLength(0)
    await expectNoAxeViolation(page)
  })

  test('the picker lists the trigger output, then the reactions before in the same branch', async ({ page }) => {
    await page.goto('/workflows/new')
    await pickTrigger(page)
    await addReaction(page, 'Then', 'Post a message · Discord')
    await addReaction(page, 'Then', 'Comment · GitHub')
    await addReaction(page, 'Otherwise', 'Comment · GitHub')

    const postPicker = row(page, 'post_message').getByLabel('Insert data into Content')
    await expect(postPicker.locator('optgroup')).toHaveCount(1)
    await expect(postPicker.locator('option[value="trigger.title"]')).toHaveText('Issue title (trigger.title)')
    // The comment runs after the message: it can read the message id too.
    await expect(row(page, 'comment').getByLabel('Insert data into Body').locator('optgroup')).toHaveCount(2)
    // "Otherwise" never sees the "then" reactions: they did not run.
    await expect(row(page, 'comment_2').getByLabel('Insert data into Body').locator('optgroup')).toHaveCount(1)

    // The placeholder goes where the cursor is, and focus comes back to the field.
    const content = field(row(page, 'post_message'), 'Content')
    await content.fill('New bug: !')
    await content.press('End')
    await content.press('ArrowLeft')
    await postPicker.selectOption('trigger.title')
    await expect(content).toHaveValue('New bug: {{ trigger.title }}!')
    await expect(content).toBeFocused()
  })

  test('saves the demo workflow, opens it, and edits it again', async ({ page }) => {
    let saved: Record<string, unknown> | null = null
    const creates = await answer(
      page,
      '/workflows',
      (request) => {
        saved = workflow('w9', request.postDataJSON().name, false, null, request.postDataJSON().definition)
        return { status: 201, json: saved }
      },
      'POST',
    )
    await answer(page, '/workflows/w9', () => ({ status: 200, json: saved }), 'GET')
    await answer(page, '/workflows/w9/runs', { status: 200, json: { runs: [], nextBefore: null } })
    await page.goto('/workflows/new')
    await buildDemo(page)
    await page.getByRole('switch', { name: en.builder.enableAfterSave }).click()
    await page.getByRole('button', { name: en.builder.save.create }).click()

    await expect(page).toHaveURL('/workflows/w9')
    expect(creates).toHaveLength(1)
    expect(creates[0].postDataJSON()).toEqual({ name: 'Bug triage', enabled: false, definition: demoDefinition })
    expect(creates[0].headers().authorization).toBe('Bearer session-token')
    await expect(page.getByRole('status').filter({ hasText: 'Bug triage is saved.' })).toBeAttached()
    await expect(page.getByRole('region', { name: en.workflows.detail.otherwise })).toContainText('Comment · GitHub')

    await page.getByRole('link', { name: en.workflows.edit }).click()
    await expect(page).toHaveURL('/workflows/w9/edit')
    await expect(page.getByRole('heading', { level: 1, name: en.pages.workflowEdit.title })).toBeVisible()
    await expect(page.getByText('3/3')).toBeVisible()
    await expect(field(page, en.builder.name)).toHaveValue('Bug triage')
    await expect(row(page, 'comment')).toContainText('area/app')
    await page.getByRole('button', { name: en.builder.back }).click()
    await expect(field(page, en.builder.condition.right)).toHaveValue('critical')
  })

  test('saves changes to an existing workflow with PATCH', async ({ page }) => {
    const existing = workflow('w9', 'Bug triage', true, null, demoDefinition)
    await answer(page, '/workflows/w9', { status: 200, json: existing }, 'GET')
    await answer(page, '/workflows/w9/runs', { status: 200, json: { runs: [], nextBefore: null } })
    const updates = await answer(page, '/workflows/w9', { status: 200, json: { ...existing, name: 'Critical bugs' } }, 'PATCH')
    await page.goto('/workflows/w9/edit')
    await field(page, en.builder.name).fill('Critical bugs')
    // Editing never turns the workflow on or off.
    await expect(page.getByRole('switch', { name: en.builder.enableAfterSave })).toHaveCount(0)
    await page.getByRole('button', { name: en.builder.save.update }).click()

    await expect(page).toHaveURL('/workflows/w9')
    expect(updates[0].postDataJSON()).toEqual({ name: 'Critical bugs', definition: demoDefinition })
  })

  test('shows the server validation errors next to the faulty reaction and field', async ({ page }) => {
    await answer(
      page,
      '/workflows',
      {
        status: 400,
        json: {
          statusCode: 400,
          message: 'Invalid workflow',
          errors: [
            { path: 'definition.then.1.params.issue_number', message: 'trigger.number is not available here' },
            { path: 'definition.then.0', message: 'Discord is not connected' },
            { path: 'definition.trigger.params.repo', message: 'unknown repository' },
          ],
        },
      },
      'POST',
    )
    await page.goto('/workflows/new')
    await buildDemo(page)
    await page.getByRole('button', { name: en.builder.save.create }).click()

    const summary = page.getByRole('alert').filter({ hasText: en.builder.save.failed })
    await expect(summary).toBeFocused()
    await expect(field(row(page, 'comment'), 'Issue number')).toHaveAttribute('aria-invalid', 'true')
    await expect(row(page, 'comment')).toContainText('trigger.number is not available here')
    await expect(row(page, 'post_message')).toContainText('Discord is not connected')
    await expect(page).toHaveURL('/workflows/new')
    await expectNoAxeViolation(page)

    // The trigger error is on step 2: the summary leads there.
    await summary.getByRole('button', { name: en.builder.save.toSettings }).click()
    await expect(page.getByText('unknown repository')).toBeVisible()
  })
})

// The states smoke.spec.ts cannot reach: each step with its content.
for (const colorScheme of ['light', 'dark'] as const) {
  for (const [language, locale] of [['en', en], ['fr', fr]] as const) {
    test(`the flow in ${language}, ${colorScheme}, has no axe violation`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await useLanguage(page, language)
      await page.goto('/workflows/new')
      await page.getByRole('button', { name: 'GitHub' }).click()
      await expectNoAxeViolation(page)
      await page.getByRole('button', { name: /^New issue/ }).click()
      await page.getByRole('button', { name: locale.builder.condition.add }).click()
      await expectNoAxeViolation(page)
      await page.getByLabel(new RegExp(`^Repo`)).fill('area/app')
      await page.getByLabel(new RegExp(`^${locale.builder.condition.left}`)).selectOption('{{ trigger.title }}')
      await page.getByRole('button', { name: locale.builder.next }).click()
      await page.getByRole('region', { name: locale.builder.reactions.then, exact: true }).getByRole('button', { name: locale.builder.reactions.add }).click()
      await page.getByRole('dialog').getByRole('button', { name: /^Post a message/ }).click()
      await expect(page.getByRole('heading', { level: 1, name: locale.builder.steps.reactions })).toBeVisible()
      await expectNoAxeViolation(page)
    })
  }
}
