import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

type Locale = {
  app: Record<string, string>
  nav: Record<string, string>
  pages: Record<string, { title: string }>
}

function readLocale(code: string): Locale {
  return JSON.parse(readFileSync(new URL(`../src/i18n/locales/${code}.json`, import.meta.url), 'utf8'))
}

const locales = { en: readLocale('en'), fr: readLocale('fr') }
const languages = ['en', 'fr'] as const

const pages = [
  { path: '/', key: 'home' },
  { path: '/login', key: 'login' },
  { path: '/register', key: 'register' },
  { path: '/confirm', key: 'confirm' },
  { path: '/services', key: 'services' },
  { path: '/workflows', key: 'workflows' },
  { path: '/workflows/new', key: 'workflowBuilder' },
  { path: '/runs', key: 'runs' },
  { path: '/does-not-exist', key: 'notFound' },
]

// Same key as src/i18n: the app reads the saved choice before the browser's languages.
async function useLanguage(page: Page, language: string) {
  await page.addInitScript((code) => localStorage.setItem('area.language', code), language)
}

for (const language of languages) {
  test.describe(`in ${language}`, () => {
    test.beforeEach(({ page }) => useLanguage(page, language))

    for (const { path, key } of pages) {
      test(`${path} shows its page`, async ({ page }) => {
        const heading = locales[language].pages[key].title
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
        await expect(page).toHaveTitle(`${heading} · AREA`)
        await expect(page.locator('html')).toHaveAttribute('lang', language)
      })
    }
  })
}

test('the main navigation marks the current page', async ({ page }) => {
  await page.goto('/services')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: 'Services' })).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('link', { name: 'Workflows' })).not.toHaveAttribute('aria-current')
})

test('the skip link is the first stop and moves focus to the content', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
})

test('the navigation works with the keyboard alone', async ({ page }) => {
  await page.goto('/')
  const workflows = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Workflows' })
  await workflows.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/workflows')
  await expect(page.getByRole('heading', { level: 1, name: 'Workflows' })).toBeVisible()
})

test.describe('language', () => {
  test.describe('with a French browser', () => {
    test.use({ locale: 'fr-FR' })

    test('starts in French', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
      await expect(page.getByRole('heading', { level: 1, name: locales.fr.pages.home.title })).toBeVisible()
    })
  })

  test('switches with the keyboard and keeps the choice', async ({ page }) => {
    await page.goto('/services')
    await expect(page.getByRole('group', { name: 'Language' })).toBeVisible()
    // The group's own label is translated too, so the buttons are found by their names alone.
    const french = page.getByRole('button', { name: 'Français' })
    await expect(french).toHaveAttribute('aria-pressed', 'false')

    await french.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await expect(french).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveTitle(`${locales.fr.pages.services.title} · AREA`)
    await expect(page.getByRole('navigation', { name: locales.fr.app.mainNav })).toBeVisible()

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await page.getByRole('group', { name: locales.fr.app.language }).getByRole('button', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1, name: locales.en.pages.services.title })).toBeVisible()
  })
})

// WCAG 2.2 A and AA rules; any violation fails the run.
const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`accessibility, ${colorScheme}`, () => {
    test.use({ colorScheme })

    for (const language of languages) {
      for (const { path, key } of pages) {
        test(`${path} in ${language} has no axe violation`, async ({ page }) => {
          await useLanguage(page, language)
          await page.goto(path)
          await expect(page.getByRole('heading', { level: 1, name: locales[language].pages[key].title })).toBeVisible()
          const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
          expect(results.violations).toEqual([])
        })
      }
    }
  })
}
