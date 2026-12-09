import { expect, test } from '@playwright/test'

const pages = [
  { path: '/', heading: 'Home' },
  { path: '/login', heading: 'Log in' },
  { path: '/register', heading: 'Create an account' },
  { path: '/services', heading: 'Services' },
  { path: '/workflows', heading: 'Workflows' },
  { path: '/workflows/new', heading: 'New workflow' },
  { path: '/runs', heading: 'Runs' },
]

for (const { path, heading } of pages) {
  test(`${path} shows its page`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page).toHaveTitle(`${heading} · AREA`)
  })
}

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/does-not-exist')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
})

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
