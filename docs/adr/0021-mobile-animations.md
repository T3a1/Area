# 0021. Mobile animations

- **Status**: Accepted
- **Date**: 2026-12-14
- **Why this deserves a record**: it adds a native dependency to the Android client, and every future animation of the app will use it.
- **Approval**: agreed by the team orally on 2026-12-14.

## Context
The app plays a brand animation at launch (#221): the blocks of the bridge move one after the other, a light band runs over the arch, the bridge moves aside for the wordmark, then an ink curtain rises on the first screen. About fifteen values change at the same time for two seconds, while the app reads the saved session and draws its first screen. If the animation runs on the JavaScript thread, that work makes it stutter.

Constraints for this project:
- The APK is built locally with `npx expo prebuild` and Gradle, without EAS (ADR-0004).
- Component tests run with Jest and React Native Testing Library (ADR-0012).
- The logo is drawn with `react-native-svg` (ADR-0019): the light band animates an SVG property.

## Alternatives considered
- **The `Animated` API of React Native** (no dependency): the native driver moves `transform` and `opacity` off the JS thread, but not SVG properties or corner radii; those would run on the JS thread, during the busiest moment of the launch.
- **Lottie** (`lottie-react-native`): plays an animation made in After Effects; needs a motion tool and an exported file nobody on the team can edit, and the shapes would no longer come from the brand SVGs.

## Decision
**`react-native-reanimated`** (with its peer `react-native-worklets`) in `mobile/` only, installed with `npx expo install` so the versions match the Expo SDK.

- Animations run on the UI thread (`useSharedValue`, `useAnimatedStyle`, `useAnimatedProps`).
- They follow the system "Remove animations" setting (`useReducedMotion`).
- Jest uses the library's resolver and `setUpTests()` (`package.json`, `jest.setup.ts`).

## Consequences
- ➕ Smooth animations while the JS thread is busy, including SVG properties.
- ➕ Springs and timelines (`withSpring`, `withDelay`, `withSequence`) without hand-written timing code.
- ➕ The Expo Babel preset already includes its plugin: no build configuration.
- ➖ Two more native modules: the APK must be rebuilt (prebuild) and checked on a device after each upgrade.
- ➖ Code inside animation callbacks runs on another thread: calling JS from there needs `scheduleOnRN`.
