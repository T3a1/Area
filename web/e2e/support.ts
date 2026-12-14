import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type Request } from '@playwright/test'

// Shared by the specs: the server is not running in these tests, each one answers the API itself.

export const en = JSON.parse(readFileSync(new URL('../src/i18n/locales/en.json', import.meta.url), 'utf8'))
export const fr = JSON.parse(readFileSync(new URL('../src/i18n/locales/fr.json', import.meta.url), 'utf8'))

export type Answer = { status: number; json?: unknown; headers?: Record<string, string> } | 'offline'

// Answers `/api<path>` (any method unless one is given) and records the requests it got.
// Routes added later win, so a test can override what `signIn` set up.
export async function answer(
  page: Page,
  path: string,
  reply: Answer | ((request: Request) => Answer),
  method?: string,
): Promise<Request[]> {
  const requests: Request[] = []
  await page.route(
    (url) => url.pathname === `/api${path}`,
    (route) => {
      if (method && route.request().method() !== method) return route.fallback()
      requests.push(route.request())
      const value = typeof reply === 'function' ? reply(route.request()) : reply
      return value === 'offline' ? route.abort('connectionrefused') : route.fulfill(value)
    },
  )
  return requests
}

export async function useLanguage(page: Page, language: string) {
  await page.addInitScript((code) => localStorage.setItem('area.language', code), language)
}

export const session = { token: 'session-token', expiresAt: '2099-01-01T00:00:00.000Z' }
export const user = { id: 'u1', email: 'ada@example.com', createdAt: '2026-12-01T10:00:00.000Z' }

// A logged-in user: the stored session, and the routes every page behind login calls.
export async function signIn(page: Page) {
  await page.addInitScript((value) => {
    // Only on the first load: a test that logs out must stay logged out after a reload.
    if (!sessionStorage.getItem('e2e.signedIn')) {
      localStorage.setItem('area.session', value)
      sessionStorage.setItem('e2e.signedIn', '1')
    }
  }, JSON.stringify(session))
  await answer(page, '/me', { status: 200, json: user })
  await answer(page, '/about.json', { status: 200, json: about })
  await answer(page, '/subscriptions', { status: 200, json: [] })
  await answer(page, '/workflows', { status: 200, json: [] }, 'GET')
}

const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

// WCAG 2.2 A and AA rules; any violation fails the test.
export async function expectNoAxeViolation(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(axeTags).analyze()
  // Rule ids and targets first, so a failure says what to fix without the whole report.
  expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)).toEqual([])
}

// The demo services, as GET /about.json describes them (ADR-0011 schemas).
export const about = {
  client: { host: '127.0.0.1' },
  server: {
    current_time: 1765000000,
    services: [
      {
        name: 'github',
        display_name: 'GitHub',
        icon_url: '/static/services/github.png',
        needs_subscription: true,
        actions: [
          {
            name: 'new_issue',
            display_name: 'New issue',
            description: 'A new issue is opened in a repository.',
            params: {
              type: 'object',
              required: ['repo'],
              properties: { repo: { type: 'string', description: 'Repository to watch, as "owner/name"' } },
            },
            output: {
              type: 'object',
              properties: {
                number: { type: 'integer', description: 'Issue number' },
                title: { type: 'string', description: 'Issue title' },
                url: { type: 'string', description: 'Issue page' },
              },
            },
          },
        ],
        reactions: [
          {
            name: 'comment',
            display_name: 'Comment',
            description: 'Comments on an issue or a pull request.',
            params: {
              type: 'object',
              required: ['repo', 'issue_number', 'body'],
              properties: {
                repo: { type: 'string', description: 'Repository, as "owner/name"' },
                issue_number: { type: 'integer', description: 'Number of the issue' },
                body: { type: 'string', description: 'Text of the comment' },
              },
            },
            output: { type: 'object', properties: { id: { type: 'integer' }, url: { type: 'string' } } },
          },
        ],
      },
      {
        name: 'discord',
        display_name: 'Discord',
        icon_url: '/static/services/discord.png',
        needs_subscription: true,
        actions: [],
        reactions: [
          {
            name: 'post_message',
            display_name: 'Post a message',
            description: 'Posts a message in a Discord channel.',
            params: {
              type: 'object',
              required: ['channel_id', 'content'],
              properties: {
                channel_id: { type: 'string', description: 'Id of the channel' },
                content: { type: 'string', description: 'Text of the message' },
              },
            },
            output: { type: 'object', properties: { id: { type: 'string' } } },
          },
        ],
      },
      {
        name: 'timer',
        display_name: 'Clock',
        icon_url: '/static/services/timer.png',
        needs_subscription: false,
        actions: [
          {
            name: 'every',
            display_name: 'Every N minutes',
            description: 'A given number of minutes has passed.',
            params: { type: 'object', required: ['every_minutes'], properties: { every_minutes: { type: 'integer' } } },
            output: { type: 'object', properties: { time: { type: 'string' } } },
          },
        ],
        reactions: [],
      },
    ],
  },
}

export const definition = {
  version: 1,
  trigger: { id: 'trigger', service: 'github', action: 'new_issue', params: { repo: 'area/app' } },
  condition: null,
  then: [{ id: 'post_message', service: 'discord', reaction: 'post_message', params: { channel_id: '42', content: 'Bug' } }],
  else: [],
}

export function workflow(id: string, name: string, enabled: boolean, lastRun: unknown = null, def: unknown = definition) {
  return {
    id,
    name,
    enabled,
    definition: def,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    lastRun,
  }
}

export function run(id: string, status: string, steps: unknown[] = [], error: string | null = null) {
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

export function runStep(id: string, service: string, reaction: string, status: string, error: string | null = null) {
  return { id, service, reaction, status, startedAt: '2026-12-12T09:00:00.000Z', finishedAt: '2026-12-12T09:00:01.000Z', error }
}
