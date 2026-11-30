# Spike: Kotlin + Jetpack Compose (+ AppAuth)

- Author(s): Thomas
- Date / timebox: 2026-11-30 / 3 h (time actually used: 3H, fill from your log_)
- Steps reached (1..n): 1, 2, 3, 4, 5 (all mobile targets)

| Step | Result | How it was checked |
|---|---|---|
| 1. Settings screen, server address persisted | Reached | Value still present after `adb shell am force-stop` + relaunch |
| 2. `GET /ping`, result displayed, error state | Reached | `Server reachable: {"status":"ok"}` with a local server; `Server unreachable: failed to connect … after 10000ms` with the server stopped |
| 3. Two languages, follows system language | Reached | `values/` (EN) + `values-fr/` (FR); UI switched to French with `cmd locale set-app-locales … fr-FR` |
| 4. OAuth URL in a Custom Tab, redirect received by deep link | Reached | GitHub OAuth App, redirect `area-spike://oauth/callback`; app shows `Redirect received, code: f83333…` |
| 5. Debug APK from the command line | Reached | `./gradlew assembleDebug` succeeded on the first run (46 s, cold daemon) |

Stack: Gradle 9.6.0 (wrapper), Android Gradle Plugin 9.5.3, Kotlin Compose plugin 2.2.10, Compose BOM 2026.02.01
(Material 3), DataStore Preferences 1.1.7, Retrofit 2.11.0, AppAuth 0.11.1. `minSdk` 26, `compileSdk`/`targetSdk` 37.

## Where we were when time ran out

All five steps were reached before the end of the timebox. The app is one Compose screen
(`MainActivity.kt`) with three sections: settings (server address + OAuth provider fields), ping, OAuth sign-in.
Every value is user-editable and stored with DataStore; nothing is hard-coded (no URL, no client ID in the code).

Not done (out of the spike targets): exchanging the authorization code for a token, navigation between several
screens, ViewModel, automated tests, custom theme.

## What consumed the most minutes

- **Emulator to host networking**: the emulator could not reach the local test server through `10.0.2.2`.
  Worked around with `adb reverse tcp:8080 tcp:8080` and the address `http://127.0.0.1:8080`. Environment issue,
  not a Compose issue.
- **Chrome first-run screen** on a fresh emulator: the Custom Tab opens Chrome's welcome screen before the
  authorization page. One-time manual step.
- **JDK version**: the machine's default JDK (25) is newer than what the Android toolchain expects; the build was run
  with `JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64`.

## What we would need to go further

- Token exchange: GitHub OAuth Apps require the `client_secret` at the token endpoint, so the exchange must happen
  on the server, not in the APK. The mobile/server OAuth flow (redirect URIs, scopes, who exchanges the code) has
  to come from auth-infra.
- Retrofit client generated from the OpenAPI description (e.g. OpenAPI Generator, `kotlin` + `retrofit2`), instead
  of the hand-written `PingApi`.
- APK built in Docker: an image with JDK 21 + Android SDK (platform 37, build-tools) and the Gradle cache.
- Pin the JDK for Gradle (toolchain or `org.gradle.java.home`) so `./gradlew assembleDebug` works whatever the
  machine's default JDK is.
- App structure for the MVP: Navigation Compose, one ViewModel per screen, a project theme (`ui/theme/`).

## Security observations (auth libs, validation, defaults, known CVEs)

- AppAuth adds PKCE (S256) and `state` by default; the Custom Tab keeps the user's password out of the app.
- A custom scheme (`area-spike://`) can be registered by another app on the device; PKCE limits the damage
  (an intercepted code is useless without the verifier). Verified Android App Links (`https://`) would be stronger
  for the MVP.
- `android:usesCleartextTraffic="true"` was set only to reach a local HTTP server. Must not ship: use HTTPS or a
  network security config limited to debug builds.
- The UI shows only the first 6 characters of the authorization code; nothing is logged.
- Server address is not validated beyond what Retrofit/OkHttp reject (invalid URL is shown as "unreachable").
- Known CVEs (checked on osv.dev against the resolved `debugRuntimeClasspath`, 2026-11-30):
  - AppAuth 0.11.1, Retrofit 2.11.0, DataStore 1.1.7, activity-compose 1.8.2, core-ktx 1.16.0, browser 1.3.0: none.
  - **OkHttp 3.14.9** (pulled transitively by Retrofit 2.11.0): CVE-2021-0341 / GHSA-3cqm-mf7h-prrj, severity
    high, hostname verifier can accept the wrong certificate; fixed in OkHttp 4.9.2. For the MVP, declare a recent
    OkHttp 4.x explicitly (or move to Retrofit 3, which uses OkHttp 4) and scan dependencies in CI.

## AI (proposed, see below)

- Level of help: high
- What the AI did well: produced a project skeleton that built on the first run; correct use of AppAuth
  (manifest placeholder `appAuthRedirectScheme`, `getAuthorizationRequestIntent`, `fromIntent`), DataStore and
  Retrofit; drove the emulator with `adb` to check steps 1–3; found the `adb reverse` workaround.
- Where it was wrong or invented an API: no invented API seen. First ping test failed because of emulator
  networking, not code.

## Verdict (1 line)

All 5 steps reached with no technical blocker, but the learning curve and day-to-day ease of use felt very steep
for a first Android project: compare with the other candidates before confirming ADR-0004.
