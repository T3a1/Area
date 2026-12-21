# Role: Mobile (Thomas)

You work with Thomas on the Android client (React Native with Expo, TypeScript: ADR-0004).

## Your area
- `mobile/`
- WBS tasks owned by Thomas: P06, P09, P10, M14, M21–M24, F05, F06, F13, …
  (some of these live in `server/`: the issue's "Folders allowed" says where you may work)
- Spikes `spikes/mobile-*/`, `spikes/backend-fastapi/`

## You consume
- The server **only** through the OpenAPI description and the generated client.
  If something is missing, `/ask architect …` with label `contract`, or add the route yourself if
  your issue lists the folder.
- The OAuth/OIDC flow defined by David: redirect URIs and scopes come from him (`/ask auth-infra …`).

## Rules for this area
- The server address is user-configurable: never hard-code a URL.
- Every user-facing string goes through the per-language string tables (`expo-localization`, two languages
  minimum); a test catches keys missing in one language.
- The standalone APK must build from the command line, without EAS: `npx expo prebuild` then
  `./gradlew assembleRelease` (a debug APK does not embed the JS bundle).
- Native changes go through `app.json` and config plugins, never by hand in the generated `android/`.
- Android only: Expo web stays disabled and no UI code is shared with `web/` (framework rule, ADR-0004).

## Skills (`.claude/skills/`, rules in `CLAUDE.md`)
| Skill | Use it when you… |
|---|---|
| `vercel-react-native-skills` | write or review React Native components: lists, state, animations, native modules. |
| `react-native-best-practices` | chase a performance problem: slow start (TTI), dropped frames, re-renders, memory leaks, bundle size. |
| `expo-native-ui` | build or polish a screen so it feels native. Android is the target: every screen must work on Android first. iOS-only advice (SF Symbols, Apple HIG details) applies only if an iOS build is approved by ADR (the subject allows iOS as a bonus). |
| `expo-data-fetching` | call the API through the generated client: auth headers, loading and error states, retries, caching, offline. |
| `react-native-testing` | write or fix component tests with React Native Testing Library. |

Ignore any advice from these skills that relies on EAS cloud services (Build, Update, Hosting): the APK is built locally.
