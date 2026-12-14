import { expect, test } from '@playwright/test'
import { en, expectNoAxeViolation, fr, signIn, useLanguage, user } from './support.ts'

const locales = { en, fr }
const languages = ['en', 'fr'] as const

// Pages a visitor sees, and pages behind login (with the API answering empty lists).
const publicPages = [
  { path: '/login', key: 'login' },
  { path: '/register', key: 'register' },
  { path: '/confirm?token=t', key: 'confirm' },
  { path: '/forgot-password', key: 'forgotPassword' },
]
const appPages = [
  { path: '/', key: 'workflows' },
  { path: '/services', key: 'services' },
  { path: '/services/discord', key: 'discord' },
  { path: '/workflows', key: 'workflows' },
  { path: '/workflows/new', key: 'workflowBuilder' },
  { path: '/runs', key: 'runs' },
  { path: '/settings', key: 'settings' },
  { path: '/does-not-exist', key: 'notFound' },
]
type Locale = typeof en

// The h1 of each page; the flow starts with its first step, a service shows its name.
function headingOf(locale: Locale, key: string): string {
  if (key === 'workflowBuilder') return locale.builder.steps.trigger
  if (key === 'discord') return 'Discord'
  return locale.pages[key].title
}

for (const language of languages) {
  test.describe(`in ${language}`, () => {
    test.beforeEach(({ page }) => useLanguage(page, language))

    for (const { path, key } of [...publicPages, ...appPages]) {
      test(`${path} shows its page`, async ({ page }) => {
        if (appPages.some((other) => other.path === path)) await signIn(page)
        const heading = headingOf(locales[language], key)
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        await expect(page).toHaveTitle(`${heading} · AREA`)
        await expect(page.locator('html')).toHaveAttribute('lang', language)
      })
    }
  })
}

test('a page behind login sends a visitor to the login page, then back', async ({ page }) => {
  await page.goto('/services')
  await expect(page).toHaveURL('/login?redirect=%2Fservices')
  await expect(page.getByRole('heading', { level: 1, name: en.pages.login.title })).toBeVisible()
})

test('the login page sends a logged-in user to the workflows', async ({ page }) => {
  await signIn(page)
  await page.goto('/login')
  await expect(page).toHaveURL('/workflows')
  await expect(page.getByRole('heading', { level: 1, name: en.pages.workflows.title })).toBeVisible()
})

test('the home address opens the workflows', async ({ page }) => {
  await signIn(page)
  await page.goto('/')
  await expect(page).toHaveURL('/workflows')
})

test('the main navigation marks the current page', async ({ page }) => {
  await signIn(page)
  await page.goto('/services')
  const nav = page.getByRole('navigation', { name: en.app.mainNav })
  await expect(nav.getByRole('link', { name: en.nav.services })).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('link', { name: en.nav.workflows })).not.toHaveAttribute('aria-current')
})

test('the avatar opens the settings', async ({ page }) => {
  await signIn(page)
  await page.goto('/workflows')
  const avatar = page.getByRole('link', { name: en.app.account.replace('{{email}}', user.email) })
  await expect(avatar).toContainText('AD')
  await avatar.click()
  await expect(page).toHaveURL('/settings')
  await expect(page.getByRole('heading', { name: user.email })).toBeVisible()
})

test('the skip link is the first stop and moves focus to the content', async ({ page }) => {
  await signIn(page)
  await page.goto('/workflows')
  await expect(page.getByRole('heading', { level: 1, name: en.pages.workflows.title })).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: en.app.skipToContent })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
})

test('the navigation works with the keyboard alone, without reloading the page', async ({ page }) => {
  await signIn(page)
  await page.goto('/workflows')
  await page.evaluate(() => ((globalThis as unknown as { marker: boolean }).marker = true))
  const services = page.getByRole('navigation', { name: en.app.mainNav }).getByRole('link', { name: en.nav.services })
  await services.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/services')
  await expect(page.getByRole('heading', { level: 1, name: en.pages.services.title })).toBeVisible()
  // Focus moves to the new page, as a page load would do.
  await expect(page.locator('#main')).toBeFocused()
  expect(await page.evaluate(() => (globalThis as unknown as { marker?: boolean }).marker)).toBe(true)
})

test.describe('language', () => {
  test.describe('with a French browser', () => {
    test.use({ locale: 'fr-FR' })

    test('starts in French', async ({ page }) => {
      await page.goto('/login')
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
      await expect(page.getByRole('heading', { level: 1, name: fr.pages.login.title })).toBeVisible()
    })
  })

  test('switches with the keyboard and keeps the choice', async ({ page }) => {
    await signIn(page)
    await page.goto('/services')
    const switcher = page.getByRole('group', { name: en.app.language })
    // The FR / EN pill of the top bar keeps the full names for screen readers.
    const french = switcher.getByRole('button', { name: /Français/ })
    await expect(french).toHaveAttribute('aria-pressed', 'false')

    await french.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    // The group's own name is translated too.
    await expect(page.getByRole('group', { name: fr.app.language }).getByRole('button', { name: /Français/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page).toHaveTitle(`${fr.pages.services.title} · AREA`)
    await expect(page.getByRole('navigation', { name: fr.app.mainNav })).toBeVisible()

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await page.getByRole('group', { name: fr.app.language }).getByRole('button', { name: /English/ }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1, name: en.pages.services.title })).toBeVisible()
  })
})

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility, ${colorScheme}`, () => {
    test.use({ colorScheme })

    for (const language of languages) {
      for (const { path, key } of [...publicPages, ...appPages]) {
        test(`${path} in ${language} has no axe violation`, async ({ page }) => {
          await useLanguage(page, language)
          if (appPages.some((other) => other.path === path)) await signIn(page)
          await page.goto(path)
          await expect(page.getByRole('heading', { level: 1, name: headingOf(locales[language], key) })).toBeVisible()
          // Wait for the data: the loaded page is what users read.
          await expect(page.getByRole('status').filter({ hasText: /…$/ })).toHaveCount(0)
          await expectNoAxeViolation(page)
        })
      }
    }
  })
}
