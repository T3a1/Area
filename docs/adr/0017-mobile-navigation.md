# 0017. Mobile navigation

- **Status**: Accepted
- **Date**: 2026-12-12
- **Why this deserves a record**: every mobile screen is reached through the navigation library, so changing it later means touching every screen, link and auth guard.

## Context
ADR-0004 chose React Native with Expo for the Android client but did not name a navigation library. M22a (#88) adds the first flow with several screens (server address, login, register, "check your inbox", home). The next mobile issues add a bottom tab bar (workflows, services, history, settings) with detail screens on top of each tab (M23, M24), and Google sign-in returns to the app through a link (M22b, #89).

Constraints for this project:
- Android first; the Android back button must follow the screen history.
- Screens only reachable when signed in, and a redirect to login when the session ends.
- One mobile developer and the MVP on 14/12: little setup, and the screens already written (`src/screens/`) must stay unchanged.
- The APK is built locally with `npx expo prebuild` and Gradle (ADR-0004): the library must work with prebuild and config plugins, without EAS.

## Alternatives considered
- **Hand-written navigation (a `switch` on a state in `App.tsx`)**: enough for the 6 screens of M22a, with no new dependency. Rejected because the tab bar and detail screens of the next issues would mean rebuilding history, the Android back button and tab state ourselves.
- **React Navigation 7 (used directly)**: the reference library, which Expo Router is built on. Rejected because every screen and link must be declared by hand in a navigator; Expo Router gives the same navigators with one file per route and handles links into the app.

## Decision
**Expo Router** (`expo-router`, with its peer dependencies `react-native-screens`, `react-native-safe-area-context`, `expo-linking`, `expo-constants`), in `mobile/` only.

- Routes live in `mobile/app/`, one file per screen. Route files stay thin: they read the session and the URL parameters, then render a screen from `src/screens/` and wire its callbacks to `router`.
- Screens never import `expo-router`, so they stay testable on their own.
- Access is decided in `app/_layout.tsx` with `Stack.Protected`: the home group needs a session, the login screens need a server address and no session, the server screen is always reachable.
- The session, the server address and the API client are shared through a React context (`src/auth/SessionContext.tsx`).
- The URL scheme is `area` (`app.json`), used later by the Google sign-in redirect.
- Versions are installed with `npx expo install`, so they match the Expo SDK.

## Consequences
- ➕ History, the Android back button, transitions and tabs come from the library.
- ➕ Each new screen of the next issues is one file in `app/`.
- ➕ Navigation is tested on the real routes with `renderRouter` from `expo-router/testing-library`.
- ➖ Four more native dependencies: the APK must be rebuilt (prebuild) and checked on a device.
- ➖ The file name is the URL: renaming a file changes the route, and links are not checked by `tsc` (typed routes are not enabled for now).
- ➖ A second way of thinking about navigation in the team: the web client uses TanStack Router with code-based routes (ADR-0013). We accept it because no UI code is shared between the clients (ADR-0004).
