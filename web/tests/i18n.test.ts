import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

type Resource = { [key: string]: string | Resource }

function readLocale(code: string): Resource {
  return JSON.parse(readFileSync(new URL(`../src/i18n/locales/${code}.json`, import.meta.url), 'utf8'))
}

// Flattens nested keys to dotted paths, as used in t() calls.
function flatten(resource: Resource, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>()
  for (const [key, value] of Object.entries(resource)) {
    const path = prefix + key
    if (typeof value === 'string') entries.set(path, value)
    else for (const entry of flatten(value, `${path}.`)) entries.set(...entry)
  }
  return entries
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort()
}

const en = flatten(readLocale('en'))
const fr = flatten(readLocale('fr'))

describe('locales', () => {
  it('French has exactly the English keys', () => {
    assert.deepEqual([...fr.keys()].sort(), [...en.keys()].sort())
  })

  for (const [code, strings] of [['en', en], ['fr', fr]] as const) {
    it(`${code} has no empty string`, () => {
      const empty = [...strings].filter(([, text]) => text.trim() === '').map(([key]) => key)
      assert.deepEqual(empty, [])
    })
  }

  it('French uses the same placeholders as English', () => {
    for (const [key, text] of en) {
      assert.deepEqual(placeholders(fr.get(key) ?? ''), placeholders(text), key)
    }
  })
})
