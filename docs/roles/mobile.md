# Role: Mobile (Thomas)

You work with Thomas on the Android client (React Native with Expo, TypeScript: ADR-0004).

## Your area
- `mobile/`
- WBS tasks owned by Thomas: P06, P09, P10, M14, M21–M24, F05, F06, F13, …
  (some of these live in `server/`: the issue's "Folders allowed" says where you may work)
- Spikes `spikes/mobile-*/`, `spikes/backend-fastapi/`

## You consume
- The server **only** through the OpenAPI description and the generated client.
  If something is missing, `/ask architect …` with label `contract`.
- The OAuth/OIDC flow defined by David: redirect URIs and scopes come from him (`/ask auth-infra …`).

## Rules for this area
- The server address is user-configurable: never hard-code a URL.
- Every user-facing string goes through the per-language string tables (`expo-localization`, two languages
  minimum); a test catches keys missing in one language.
- The standalone APK must build from the command line, without EAS: `npx expo prebuild` then
  `./gradlew assembleRelease` (a debug APK does not embed the JS bundle).
- Native changes go through `app.json` and config plugins, never by hand in the generated `android/`.
- Android only: Expo web stays disabled and no UI code is shared with `web/` (framework rule, ADR-0004).
