# 0022. Mobile font: Manrope

- **Status**: Accepted
- **Date**: 2026-12-14
- **Why this deserves a record**: it adds two dependencies to the Android client and changes how every text of the app is drawn.
- **Approval**: agreed by the team orally on 2026-12-14.

## Context
The brand guidelines (`docs/design/README.md`, Typography) set **Manrope** for both clients, with the weights 400, 600, 700 and 800 used by the text styles, and say that the Android app bundles it with `expo-font` once an ADR accepts it. Until now the app used the system font (Roboto on most phones).

Constraints for this project:
- The APK is built locally with `npx expo prebuild` and Gradle, without EAS (ADR-0004); it must work offline.
- Native changes go through `app.json` and config plugins (ADR-0004).
- Sizes stay in `sp` and follow the system text size.
- React Native has no app-wide default font: each text style names its family.

## Alternatives considered
- **Keep the system font**: no work, but the app does not look like the mockups or the web client.
- **Load the font at runtime** (`useFonts`): the first screen would wait for the files or flash in the system font, and it does not work together with the native splash and the startup animation (#220, #221).
- **Copy the TTF files into `mobile/assets/fonts/`**: works, but the files are not versioned with a licence and an upstream source.

## Decision
- **`expo-font`** (config plugin) and **`@expo-google-fonts/manrope`** (the font files, OFL-1.1), installed with `npx expo install`.
- The plugin embeds the four files at build time as one **Android font family** named `Manrope` (an XML font resource), so `fontWeight` picks the matching file.
- `fontFamily` in `src/theme.ts`; every text style sets it next to its `fontSize`.
- A test (`src/fontFamily.test.ts`) fails if a style with a `fontSize` has no `fontFamily`.

## Consequences
- ➕ The app uses the brand font, offline, from the first frame.
- ➕ The existing weight tokens (`fontWeight.regular` to `fontWeight.heavy`) keep working.
- ➕ The test catches text styles added later without the family.
- ➖ About 400 KB more in the APK (four TTF files).
- ➖ A new text style must remember `fontFamily` (the test reminds it).
- ➖ Text is a little wider than with Roboto: screens must be checked with large system text sizes.
