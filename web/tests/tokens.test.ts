import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

// WCAG 2.2: 4.5:1 for body text (1.4.3), 3:1 for control outlines and focus (1.4.11).
const TEXT = 4.5
const NON_TEXT = 3

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8')
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)')

function readColors(block: string): Map<string, string> {
  const colors = new Map<string, string>()
  for (const [, name, hex] of block.matchAll(/--(color-[\w-]+):\s*(#[0-9a-f]{6})/gi)) {
    colors.set(name, hex)
  }
  return colors
}

const light = readColors(css.slice(0, darkStart))
const dark = new Map([...light, ...readColors(css.slice(darkStart))])

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// [foreground, background, minimum ratio]
const pairs: [string, string, number][] = [
  ...['color-bg', 'color-surface'].flatMap((bg): [string, string, number][] => [
    ['color-text', bg, TEXT],
    ['color-text-muted', bg, TEXT],
    ['color-accent', bg, TEXT],
    ['color-accent-hover', bg, TEXT],
    ['color-success', bg, TEXT],
    ['color-danger', bg, TEXT],
    ['color-border-strong', bg, NON_TEXT],
    ['color-focus', bg, NON_TEXT],
  ]),
  ['color-on-accent', 'color-accent', TEXT],
  ['color-on-accent', 'color-accent-hover', TEXT],
  ['color-trigger', 'color-trigger-soft', TEXT],
  ['color-condition', 'color-condition-soft', TEXT],
  ['color-reaction', 'color-reaction-soft', TEXT],
  ['color-text', 'color-trigger-soft', TEXT],
  ['color-text', 'color-condition-soft', TEXT],
  ['color-text', 'color-reaction-soft', TEXT],
  ['color-danger', 'color-danger-soft', TEXT],
  // A selected builder step: its muted text sits on the soft role colour.
  ['color-text-muted', 'color-trigger-soft', TEXT],
  ['color-text-muted', 'color-reaction-soft', TEXT],
  ['color-trigger', 'color-surface', TEXT],
  ['color-condition', 'color-surface', TEXT],
  ['color-reaction', 'color-surface', TEXT],
]

for (const [theme, colors] of [['light', light], ['dark', dark]] as const) {
  describe(`${theme} theme contrast`, () => {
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
}
