/** Colors, named by role.*/
export const colors = {
  background: '#FFFFFF',
  surface: '#F1F1F3',
  text: '#111111',
  textMuted: '#555555',
  border: '#767676',
  primary: '#111111',
  onPrimary: '#FFFFFF',
  disabled: '#767676',
  danger: '#B3261E',
  success: '#1B7A43',
  violet: '#E4DEFF',
  yellow: '#FFE58A',
  mint: '#D3F3E3',
  pink: '#FFD6D1',
  blue: '#D6E8FF',
} as const;

/** Spacing scale (dp). */
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

/** Corner radii (dp). */
export const radius = { s: 12, m: 16, l: 20, xl: 28 } as const;

/** Font sizes (sp, follow the system text size). */
export const fontSize = { s: 14, m: 16, l: 18, xl: 24, xxl: 32 } as const;

/** Font weights, as the strings React Native expects. */
export const fontWeight = { regular: '400', bold: '700', heavy: '800' } as const;

/** Minimum touch target side (dp), per Android guidelines. */
export const minTouchSize = 48;
