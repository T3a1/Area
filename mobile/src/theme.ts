/** Colors, named by role.*/
export const colors = {
  background: '#FFFFFF',
  surface: '#F1F1F3',
  text: '#111111',
  textSecondary: '#333333',
  textMuted: '#555555',
  border: '#767676',
  primary: '#111111',
  onPrimary: '#FFFFFF',
  disabled: '#767676',
  danger: '#B3261E',
  success: '#1B7A43',
  warning: '#C26A00',
  accent: '#4B3BD6',
  track: '#E3E3E6',
  violet: '#E4DEFF',
  yellow: '#FFE58A',
  mint: '#D3F3E3',
  pink: '#FFD6D1',
  blue: '#D6E8FF',
  ink: '#111111',
} as const;

/** Card colors, used in turn down a list. */
export const cardColors = [colors.violet, colors.yellow, colors.mint, colors.pink, colors.blue] as const;

/** Spacing scale (dp). */
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

/** Corner radii (dp). */
export const radius = { s: 12, m: 16, l: 20, xl: 24, xxl: 28, xxxl: 32 } as const;

/** Font sizes (sp, follow the system text size). */
export const fontSize = { xs: 13, s: 14, ms: 15, m: 16, ml: 17, l: 18, xl: 24, xxl: 32, xxxl: 34 } as const;

/**
 * Font family of every text: Manrope, bundled by the `expo-font` config plugin as an
 * Android font family with the weights 400, 600, 700 and 800 (ADR-0022), so
 * `fontWeight` picks the matching file.
 */
export const fontFamily = 'Manrope';

/** Font weights, as the strings React Native expects. */
export const fontWeight = { regular: '400', semibold: '600', bold: '700', heavy: '800' } as const;

/** Minimum touch target side (dp), per Android guidelines. */
export const minTouchSize = 48;

/** Heights of the form controls (dp), both above `minTouchSize`. */
export const controlHeight = { field: 54, button: 56 } as const;
