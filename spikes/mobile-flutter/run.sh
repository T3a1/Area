#!/bin/sh
# One command: start the emulator if needed, serve the /ping stub, run the app.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/development/flutter/bin:$PATH"
# Flutter probes 169.254.169.254 on startup; some networks never answer and it hangs.
export BOT=false

if ! adb get-state >/dev/null 2>&1; then
  flutter emulators --launch Pixel_9a
  adb wait-for-device
  until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
fi

# Stub server: GET /ping returns {"status":"ok"}; the app reaches it at http://10.0.2.2:8080
python3 -m http.server 8080 -d stub >/dev/null 2>&1 &
trap 'kill $!' EXIT

flutter run
