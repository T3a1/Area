# Spike: Flutter

- Author(s): Thomas
- Date / timebox: 2026-11-30, 40 min; setup (SDK install, empty project) done before the timer
- Steps reached (1..n): 1, 2, 3, 4, 5 (all five, checked on the `Pixel_9a` emulator)

Run everything with one command: `./run.sh` (starts the emulator if needed, serves the `/ping` stub on port 8080, runs the app).

## Where we were when time ran out

All five mobile steps work in a single page (`lib/main.dart`, 125 lines):

1. Server address typed in a text field, saved with `shared_preferences`, still there after a force-stop.
2. `GET <server>/ping` shows `200 {"status":"ok"}`; with the stub stopped it shows "Server unreachable".
3. English and French follow the app/system language (checked with `adb shell cmd locale set-app-locales <pkg> --locales fr-FR`).
4. "Sign in with GitHub" opens the authorization URL in a Custom Tab through `flutter_web_auth_2`; the redirect `area-spike://oauth/callback` comes back to the app and the received `code` is displayed.
5. `flutter build apk --debug` builds `build/app/outputs/flutter-apk/app-debug.apk` (runs Gradle `assembleDebug`, 72 s warm).

## What consumed the most minutes

- Tooling, not code. Writing the code and getting `flutter analyze` clean was quick; most of the time went to the points below.
- During setup, the first launch of the Flutter tool hung with no output. It probes `http://169.254.169.254` to detect Azure CI; on our network the TCP connection opens but never answers, and the read has no timeout. Fix: `export BOT=false` (done in `run.sh`).
- The emulator was killed whenever the background shell that started it ended; it has to be started detached (`setsid nohup`) or from a terminal.
- Disk space: Flutter SDK ~2 GB plus Gradle caches; `/home` was nearly full and needed cleanup before the build.

## What we would need to go further

- Exchange the OAuth `code` on the server (never in the app: the client secret must stay server-side), and add PKCE + `state`.
- Real i18n with `gen-l10n` (ARB files) instead of a Dart map.
- Client generated from the OpenAPI description (e.g. `openapi-generator` dart-dio).
- Run the APK build in Docker (official image `ghcr.io/cirruslabs/flutter`).

## Security observations (auth libs, validation, defaults, known CVEs)

- `flutter_web_auth_2` 6.1.0 uses a Custom Tab (not a WebView), which is the recommended pattern for OAuth on Android.
- The spike sends no `state` and no PKCE: fine for a spike, required in the MVP.
- The `area-spike://` scheme is also declared by the Compose and React Native spike apps; any app can claim a custom scheme, so the redirect can be intercepted. App Links (verified `https://`) or PKCE are needed in the MVP.
- Plain HTTP is allowed only in the debug manifest (`usesCleartextTraffic`); release builds keep the Android default (HTTPS only).
- The Flutter tool sends analytics by default; disabled with `flutter --disable-analytics`.
- No known CVE checked for the four packages used (`flutter_web_auth_2`, `shared_preferences`, `http`, `material_ui`).

## AI (proposed, see below)

- Level of help: high
- What the AI did well: minimal single-page code that compiled on the second try; found the root cause of the tool hang by reading the Flutter tool source (`bot_detector.dart`).
- Where it was wrong or invented an API: imported `GlobalMaterialLocalizations` from `flutter_localizations`, but Flutter 3.50 templates use the `material_ui` package, which already exports it (ambiguous import, fixed by removing the dependency). Its first attempts to keep the emulator running in the background failed.

## Verdict (1 line)

Flutter is so far the easiest to read and understand, runs on iOS too and has hot reload, but probably has more limits than a more complete native language.
