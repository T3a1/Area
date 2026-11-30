#!/usr/bin/env bash
# One-command launcher for the React Native spike.
#   ./run.sh           build the release APK if sources changed, start the stub server and the emulator,
#                      install and open the app. Ctrl+C stops the stub (the emulator keeps running).
#   ./run.sh --build   force a rebuild.
# Env: AVD (default Pixel_9a), PORT (stub port, default 8080), ANDROID_HOME (required).
set -euo pipefail

cd "$(dirname "$0")"
AVD="${AVD:-Pixel_9a}"
PORT="${PORT:-8080}"
PACKAGE="com.area.spike.reactnative"
APK="android/app/build/outputs/apk/release/app-release.apk"

log() { printf '\033[1;34m==> %s\033[0m\n' "$*"; }
die() { printf '\033[1;31mError: %s\033[0m\n' "$*" >&2; exit 1; }

[ -n "${ANDROID_HOME:-}" ] || die "ANDROID_HOME is not set"
ADB="$ANDROID_HOME/platform-tools/adb"
EMULATOR="$ANDROID_HOME/emulator/emulator"

# 1. Dependencies
if [ ! -d node_modules ]; then
  log "Installing npm dependencies"
  npm install
fi

# 2. Build when forced, when the APK is missing, or when a source file is newer than the APK
needs_build=false
if [ "${1:-}" = "--build" ] || [ ! -f "$APK" ]; then
  needs_build=true
elif [ -n "$(find App.tsx index.ts src app.json package.json -newer "$APK" -print -quit)" ]; then
  needs_build=true
fi
if $needs_build; then
  log "Generating android/ (expo prebuild)"
  CI=1 npx expo prebuild --platform android --no-install
  log "Building release APK (a few minutes the first time)"
  (cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 --console=plain -q)
else
  log "APK up to date, skipping build (use --build to force)"
fi

# 3. Stub server (only if nothing already answers on the port)
STUB_PID=""
if curl -s -m 2 "http://localhost:$PORT/ping" >/dev/null; then
  log "Something already answers on port $PORT, reusing it"
else
  log "Starting stub server on port $PORT"
  PORT="$PORT" node stub/server.js &
  STUB_PID=$!
  trap '[ -n "$STUB_PID" ] && kill "$STUB_PID" 2>/dev/null; echo; log "Stub stopped"' EXIT
fi

# 4. Emulator (only if no device is connected)
if ! "$ADB" get-state >/dev/null 2>&1; then
  log "Starting emulator $AVD"
  "$EMULATOR" -avd "$AVD" >/dev/null 2>&1 &
  disown
fi
log "Waiting for the device to boot"
"$ADB" wait-for-device
until [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 2; done

# 5. Install and open the app
log "Installing $APK"
"$ADB" install -r "$APK" >/dev/null
"$ADB" shell am force-stop "$PACKAGE"
"$ADB" shell monkey -p "$PACKAGE" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1

log "App started. Server address to type in the app: http://10.0.2.2:$PORT"
if [ -n "$STUB_PID" ]; then
  log "Stub logs below. Ctrl+C to stop."
  wait "$STUB_PID"
fi
