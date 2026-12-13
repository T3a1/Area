import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

// WCAG 2.2: 4.5:1 for body text (1.4.3), 3:1 for control outlines, focus and graphics (1.4.11).
const TEXT = 4.5
const NON_TEXT = 3

const blocs = readFileSync(new URL('../src/styles/blocs.css', import.meta.url), 'utf8')
const guidelines = readFileSync(new URL('../../docs/design/tokens.css', import.meta.url), 'utf8')

describe('Blocs tokens', () => {
  // The web build only sees web/, so it keeps a copy: regenerate it with
  // `cp docs/design/tokens.css web/src/styles/blocs.css` when the guidelines change.
  it('src/styles/blocs.css is the same as docs/design/tokens.css', () => {
    assert.equal(blocs, guidelines)
  })
})

const colors = new Map<string, string>()
for (const [, name, hex] of blocs.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)) colors.set(name, hex)

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const pastels = ['violet', 'mint', 'yellow', 'pink', 'blue']

// [foreground, background, minimum ratio]: every pair the web client draws.
const pairs: [string, string, number][] = [
  // Text on the page and on neutral blocks.
  ...['paper', 'surface'].flatMap((bg): [string, string, number][] => [
    ['ink', bg, TEXT],
    ['text-secondary', bg, TEXT],
    ['text-muted', bg, TEXT],
    ['danger', bg, TEXT],
    ['accent', bg, TEXT],
    ['control-off', bg, NON_TEXT],
    ['accent', bg, NON_TEXT],
  ]),
  ['paper', 'ink', TEXT],
  ['paper', 'text-secondary', TEXT],
  ['ink', 'line', TEXT],
  ['icon-idle', 'surface', NON_TEXT],
  // Text, switches and focus on pastel blocks (never text-muted there).
  ...pastels.flatMap((bg): [string, string, number][] => [
    ['ink', bg, TEXT],
    ['text-secondary', bg, TEXT],
    ['control-off', bg, NON_TEXT],
    ['accent', bg, NON_TEXT],
  ]),
  // Remove buttons on builder steps.
  ['danger', 'violet', TEXT],
  ['danger', 'mint', TEXT],
  // Status badge icons.
  ['success', 'mint', TEXT],
  ['danger', 'pink', TEXT],
  ['warning-ink', 'yellow', TEXT],
]

describe('Blocs contrast', () => {
  for (const [fg, bg, min] of pairs) {
    it(`${fg} on ${bg} is at least ${min}:1`, () => {
      const fgHex = colors.get(fg)
      const bgHex = colors.get(bg)
      assert.ok(fgHex && bgHex, `missing token ${fgHex ? bg : fg}`)
      const ratio = contrast(fgHex, bgHex)
      assert.ok(ratio >= min, `${fgHex} on ${bgHex} is ${ratio.toFixed(2)}:1`)
    })
  }
})
