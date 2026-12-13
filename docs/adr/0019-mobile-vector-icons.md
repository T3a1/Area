# 0019. Mobile vector icons

- **Status**: Accepted
- **Date**: 2026-12-13
- **Why this deserves a record**: it adds a native dependency to the Android client, and every icon of the app will be drawn with it.

## Context
The Blocs mockups draw every icon as an SVG on a 24-unit grid (tab bar, chevrons, service and history icons, the "le pont" logo). React Native has no SVG support of its own. For the tab bar (M24c, #186) we first drew the workflows icon and the 8-tooth gear with positioned `View`s: about 130 lines for two icons, the gear outline could only be approximated (solid teeth, a hole cut in the background color), and each next icon (Services #90, History #93, chevrons) would need the same hand work.

Constraints for this project:
- The APK is built locally with `npx expo prebuild` and Gradle, without EAS (ADR-0004).
- Android first; no UI code shared with `web/` (ADR-0004).
- Component tests run with Jest and React Native Testing Library (ADR-0012).

## Alternatives considered
- **Shapes drawn with `View`s** (no dependency): works for simple lines and circles, but every icon is hand-computed geometry, curves and outlined shapes cannot be drawn exactly, and the code is long and hard to review.
- **PNG images per icon and state**: exact, but one file per icon, color and screen density, colors cannot follow the theme, and icons blur when scaled.
- **An icon font (e.g. `@expo/vector-icons`)**: many ready icons, but not the mockup icons (the symmetric gear, the workflows icon), and a font for a handful of icons.

## Decision
**`react-native-svg`** in `mobile/` only, installed with `npx expo install react-native-svg` so its version matches the Expo SDK.

- Icons are React components in `mobile/src/components/` that copy the mockup SVG paths (`<Svg viewBox="0 0 24 24">`, `<Path d="…">`), with the color passed as a prop.
- It is only used for icons and small illustrations, not for charts or animations.

## Consequences
- ➕ The mockup SVGs are copied as they are: exact shapes, short code (the tab icons go from about 130 to about 50 lines).
- ➕ Icons scale and take any theme color.
- ➕ Works with `expo prebuild` with no config plugin; Jest renders it through the `jest-expo` preset.
- ➖ One more native module: the APK must be rebuilt (prebuild) and checked on a device after each upgrade.
- ➖ A slightly bigger APK and JS bundle.
