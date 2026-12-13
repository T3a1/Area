import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const en = JSON.parse(readFileSync(new URL('../src/i18n/locales/en.json', import.meta.url), 'utf8'))
const fr = JSON.parse(readFileSync(new URL('../src/i18n/locales/fr.json', import.meta.url), 'utf8'))

// The subject's about.json format; the server is not running in these tests.
const about = {
  client: { host: '127.0.0.1' },
  server: {
    current_time: 1765000000,
    services: [
      {
        name: 'github',
        actions: [{ name: 'issue_opened', description: 'An issue is opened' }],
        reactions: [{ name: 'comment_issue', description: 'Comment on an issue' }],
      },
      {
        name: 'discord',
        actions: [],
        reactions: [{ name: 'post_message', description: 'Post a message in a channel' }],
      },
    ],
  },
}

async function serveAbout(page: Page, status = 200) {
  await page.route('**/about.json', (route) =>
    status === 200 ? route.fulfill({ json: about }) : route.fulfill({ status, body: 'down' }),
  )
}

async function useLanguage(page: Page, language: string) {
  await page.addInitScript((code) => localStorage.setItem('area.language', code), language)
}

const canvas = (page: Page) => page.locator('.react-flow')
// Exact: a link is a group too, and its name contains the names of both its steps.
const step = (page: Page, name: string) => canvas(page).getByRole('group', { name, exact: true })

test.describe('builder', () => {
  test.beforeEach(({ page }) => serveAbout(page))

  test('offers the actions and reactions of about.json', async ({ page }) => {
    await page.goto('/workflows/new')
    const catalogue = page.getByRole('complementary', { name: 'Add a step' })
    await expect(catalogue.getByRole('heading', { level: 3, name: 'github' })).toBeVisible()
    await expect(catalogue.getByRole('button', { name: 'Add trigger: An issue is opened' })).toBeVisible()
    await expect(catalogue.getByRole('button', { name: 'Add reaction: Comment on an issue' })).toBeVisible()
    await expect(catalogue.getByRole('button', { name: 'Add reaction: Post a message in a channel' })).toBeVisible()
    await expect(page.getByText('Pick a trigger and at least one reaction in the list.')).toBeVisible()
  })

  test('adds, moves and removes steps with the keyboard alone', async ({ page }) => {
    await page.goto('/workflows/new')
    const addTrigger = page.getByRole('button', { name: 'Add trigger: An issue is opened' })
    await addTrigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status').filter({ hasText: 'Trigger added: An issue is opened.' })).toBeAttached()

    // A second trigger is refused, and the button says why.
    await expect(addTrigger).toHaveAttribute('aria-disabled', 'true')
    await expect(addTrigger).toHaveAccessibleDescription(en.builder.catalogue.triggerTaken)
    await page.keyboard.press('Enter')
    await expect(canvas(page).getByRole('group')).toHaveCount(1)

    await page.getByRole('button', { name: 'Add reaction: Post a message in a channel' }).focus()
    await page.keyboard.press('Enter')
    const trigger = step(page, 'Trigger: An issue is opened (github)')
    const reaction = step(page, 'Reaction: Post a message in a channel (discord)')
    await expect(trigger).toBeVisible()
    await expect(reaction).toBeVisible()

    // A new step is selected: Shift+arrow moves it by a bigger step.
    await reaction.focus()
    await expect(reaction).toHaveClass(/selected/)
    const before = await reaction.boundingBox()
    await page.keyboard.press('Shift+ArrowRight')
    await expect.poll(async () => (await reaction.boundingBox())?.x).toBeGreaterThan(before!.x)
    await expect(page.getByText(/Step moved right\. New position: x \d+, y \d+\./)).toBeAttached()

    // Delete removes the selected step and focus lands on the canvas heading, not on <body>.
    await page.keyboard.press('Delete')
    await expect(reaction).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2, name: 'Workflow' })).toBeFocused()
    await expect(page.getByRole('status').filter({ hasText: 'Removed: Post a message in a channel.' })).toBeAttached()

    // Each step also has its own Remove button.
    await trigger.getByRole('button', { name: 'Remove An issue is opened' }).focus()
    await page.keyboard.press('Enter')
    await expect(canvas(page).getByRole('group')).toHaveCount(0)
    await expect(addTrigger).not.toHaveAttribute('aria-disabled')
  })

  test('unselects a step with Escape and selects it again with Enter', async ({ page }) => {
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: 'Add reaction: Comment on an issue' }).click()
    const reaction = step(page, 'Reaction: Comment on an issue (github)')
    await expect(reaction).toHaveClass(/selected/)
    await reaction.focus()
    await page.keyboard.press('Escape')
    await expect(reaction).not.toHaveClass(/selected/)
    // React Flow blurs a node when Escape unselects it: the user Tabs back to it first.
    await expect(reaction).not.toBeFocused()
    await reaction.focus()
    await page.keyboard.press('Enter')
    await expect(reaction).toHaveClass(/selected/)
  })

  test('sets a condition and links the steps with the keyboard alone', async ({ page }) => {
    await page.goto('/workflows/new')
    const add = async (name: string) => {
      await page.getByRole('button', { name }).focus()
      await page.keyboard.press('Enter')
    }
    await add('Add trigger: An issue is opened')
    await add('Add a condition')
    await expect(page.getByRole('status').filter({ hasText: en.builder.announce.conditionAdded })).toBeAttached()
    await expect(page.getByRole('button', { name: 'Add a condition' })).toHaveAttribute('aria-disabled', 'true')
    await add('Add reaction: Post a message in a channel')

    // The condition's parameters, typed into plain fields.
    const form = page.getByRole('region', { name: 'Condition' })
    await form.getByLabel('Value to test').focus()
    await page.keyboard.type('{{ trigger.title }}')
    await form.getByLabel('Comparison').selectOption('contains')
    await form.getByLabel('Compared with').fill('critical')
    const conditionStep = step(page, 'Condition: {{ trigger.title }} contains critical')
    await expect(conditionStep).toBeVisible()
    await form.getByLabel('Comparison').selectOption('exists')
    await expect(form.getByLabel('Compared with')).toHaveCount(0)
    await expect(step(page, 'Condition: {{ trigger.title }} exists')).toBeVisible()

    // Trigger, then condition, then reaction.
    const links = page.getByRole('region', { name: 'Links' })
    const trigger = 'Trigger: An issue is opened (github)'
    const conditionName = 'Condition: {{ trigger.title }} exists'
    const reaction = 'Reaction: Post a message in a channel (discord)'
    await links.getByLabel('From').selectOption({ label: trigger })
    await links.getByLabel('Then run').selectOption({ label: conditionName })
    await links.getByRole('button', { name: 'Link the steps' }).focus()
    await page.keyboard.press('Enter')
    await links.getByLabel('From').selectOption({ label: conditionName })
    await links.getByLabel('Then run').selectOption({ label: reaction })
    await page.keyboard.press('Enter')
    await expect(links.getByRole('listitem')).toHaveText([
      `${trigger} then ${conditionName}Remove`,
      `${conditionName} then ${reaction}Remove`,
    ])
    await expect(canvas(page).locator('.react-flow__edge')).toHaveCount(2)
    await expect(step(page, `${trigger} then ${conditionName}`)).toBeAttached()

    // A refused link says why, next to the field and out loud.
    await links.getByLabel('From').selectOption({ label: reaction })
    await links.getByLabel('Then run').selectOption({ label: trigger })
    await links.getByRole('button', { name: 'Link the steps' }).click()
    await expect(links.getByLabel('Then run')).toHaveAccessibleDescription(en.builder.links.error.intoTrigger)
    await expect(page.getByRole('status').filter({ hasText: en.builder.links.error.intoTrigger })).toBeAttached()
    await expect(links.getByRole('listitem')).toHaveCount(2)

    // Each link has its own Remove button; focus stays in the Links section.
    await links.getByRole('button', { name: `Remove the link ${conditionName} then ${reaction}` }).focus()
    await page.keyboard.press('Enter')
    await expect(links.getByRole('listitem')).toHaveCount(1)
    await expect(links.getByRole('heading', { name: 'Links' })).toBeFocused()

    // Removing a step removes its links.
    await step(page, conditionName).getByRole('button', { name: 'Remove {{ trigger.title }} exists' }).click()
    await expect(links.getByRole('listitem')).toHaveCount(0)
    await expect(canvas(page).locator('.react-flow__edge')).toHaveCount(0)
  })

  test('shows the step names in French', async ({ page }) => {
    await useLanguage(page, 'fr')
    await page.goto('/workflows/new')
    await page.getByRole('button', { name: 'Ajouter le déclencheur : An issue is opened' }).click()
    await expect(step(page, 'Déclencheur : An issue is opened (github)')).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: fr.builder.canvas.title })).toBeVisible()
  })
})

test('explains a failed catalogue load and retries', async ({ page }) => {
  let fail = true
  await page.route('**/about.json', (route) =>
    fail ? route.fulfill({ status: 503, body: 'down' }) : route.fulfill({ json: about }),
  )
  await page.goto('/workflows/new')
  await expect(page.getByRole('alert')).toContainText(en.builder.catalogue.error)
  fail = false
  await page.getByRole('button', { name: en.builder.catalogue.retry }).click()
  await expect(page.getByRole('button', { name: 'Add trigger: An issue is opened' })).toBeVisible()
})

// Same WCAG tags as smoke.spec.ts, on the states smoke.spec.ts cannot reach: a loaded catalogue, selected steps,
// the condition form and a link.
const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [language, locale] of [['en', en], ['fr', fr]] as const) {
    test(`the builder with steps in ${language}, ${colorScheme}, has no axe violation`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await useLanguage(page, language)
      await serveAbout(page)
      await page.goto('/workflows/new')
      const services = locale.builder.catalogue
      await page.getByRole('button', { name: `${services.addTrigger} An issue is opened` }).click()
      await page.getByRole('button', { name: services.addCondition }).click()
      await page
        .getByRole('button', { name: `${services.addReaction} Post a message in a channel` })
        .click()
      await expect(canvas(page).getByRole('group')).toHaveCount(3)
      // A link drawn from the form, so axe also checks the edges and the link list.
      await page.getByRole('button', { name: locale.builder.links.connect }).click()
      await expect(canvas(page).locator('.react-flow__edge')).toHaveCount(1)
      const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
      expect(results.violations).toEqual([])
    })
  }
}
