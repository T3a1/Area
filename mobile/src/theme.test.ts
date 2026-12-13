import { colors } from './theme';

/** Relative luminance (WCAG 2.x) of a `#RRGGBB` color, from 0 to 1. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio (WCAG 2.x) of two `#RRGGBB` colors, from 1 to 21; order-independent. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('theme colors meet WCAG AA contrast', () => {
  // Every pair the UI uses. Text: 4.5:1 (SC 1.4.3). Borders: 3:1 (SC 1.4.11).
  test.each([
    ['text on background', colors.text, colors.background, 4.5],
    ['textMuted on background', colors.textMuted, colors.background, 4.5],
    ['textSecondary on background', colors.textSecondary, colors.background, 4.5],
    ['textSecondary on mint', colors.textSecondary, colors.mint, 4.5],
    ['text on surface', colors.text, colors.surface, 4.5],
    ['textMuted on surface', colors.textMuted, colors.surface, 4.5],
    ['placeholder (border) on background', colors.border, colors.background, 4.5],
    ['danger on background', colors.danger, colors.background, 4.5],
    ['success on background', colors.success, colors.background, 4.5],
    ['onPrimary on primary', colors.onPrimary, colors.primary, 4.5],
    ['onPrimary on disabled', colors.onPrimary, colors.disabled, 4.5],
    ['text on violet', colors.text, colors.violet, 4.5],
    ['text on yellow', colors.text, colors.yellow, 4.5],
    ['text on mint', colors.text, colors.mint, 4.5],
    ['text on pink', colors.text, colors.pink, 4.5],
    ['text on blue', colors.text, colors.blue, 4.5],
    ['border on background', colors.border, colors.background, 3],
  ])('%s', (_name, foreground, background, minimum) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(minimum);
  });
});
