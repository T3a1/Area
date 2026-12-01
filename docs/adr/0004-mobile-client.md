# 0004. Android client technology

- **Status**: Proposed (revised 2026-12-01 after the mobile spikes: Flutter replaces Kotlin + Compose)
- **Date**: 2026-12-01
- **Why this deserves a record**: the school rule on cross-platform frameworks decides which options are allowed, and the mobile spikes changed the provisional choice.

## Context
See [tech-selection-frontend.md](../plan/tech-selection-frontend.md#part-b-android-client). Android only, configurable server address, OAuth on mobile, WCAG AA, two languages, APK built in Docker.

School rule, as stated in #35 and #36: a framework that builds both the web and the mobile client is forbidden, so web and mobile must use **different** frameworks. Flutter and React Native are allowed for mobile as long as the web client does not use them. The web client is React or Svelte (ADR-0005), so Flutter is allowed; React Native would be borderline if web is React. **To be confirmed by the team, see #11.**

Three candidates were spiked on the same five targets (`spikes/README.md`); all three reached every step (`spikes/DISTANCE.md`):
- **Kotlin + Compose** (#11): no technical blocker, but the steepest learning curve for a first Android project.
- **React Native (Expo)** (#35): simple, but a debug APK does not contain the JS bundle (standalone APK needs a release build) and strings live outside Android resources.
- **Flutter** (#36): a single page of 125 lines, the easiest code to read; one-command debug APK build.

## Alternatives considered
- **Kotlin + Jetpack Compose**: native and Google's recommended toolkit; rejected because the learning curve felt much steeper for the team, for the same result in the spike.
- **React Native (Expo)**: fast to write; rejected because the standalone APK needs a release build, it adds a JS layer on top of Gradle, and it is borderline under the school rule if the web client is React.
- **Kotlin + Views (XML)**: not spiked (#12); same native learning curve as Compose, with a more verbose UI model.

## Decision
**Flutter** (Dart, Material 3). Packages validated in the spike: `shared_preferences` for the server address, `http` for the API, `flutter_web_auth_2` for the OAuth redirect (Custom Tab + `area-spike://` deep link), Flutter localization for English and French. The API client is generated from the OpenAPI description (generator to choose at MVP).

The decision matrix ([tech-selection-frontend.md B.3](../plan/tech-selection-frontend.md#part-b-android-client)) gives Compose 68/85 and Flutter 67/85 (67/80 and 62/80 without the iOS bonus). Flutter is kept because its lowest score (OAuth: no PKCE and no `state` check in the spike) is work we can add, while Compose's lowest score (learning curve) is a lasting cost for a single mobile developer new to Android (B.4).

## Consequences
- ➕ Code that is easy to read and write; hot reload; one command for the debug APK (`flutter build apk --debug`).
- ➕ iOS becomes possible later from the same code (bonus).
- ➖ Not native: platform behaviour (accessibility, deep links) goes through plugins; check TalkBack early.
- ➖ The spike did not use PKCE or check `state`: both must be added for the real OAuth flow (custom schemes can be claimed by other apps).
- ➖ Heavy tooling: Flutter SDK ~2 GB plus Gradle caches, also in the Docker image that builds the APK.
- ➖ Presentation logic duplicated with the web client; accepted, all rules stay on the server.
