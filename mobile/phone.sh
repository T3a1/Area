#!/usr/bin/env bash
# Build the release APK, install it on the USB phone and open the adb tunnel to the server.
#
# Usage (from anywhere):
#   mobile/phone.sh            build + install + tunnel   (the usual case)
#   mobile/phone.sh build      build only
#   mobile/phone.sh install    install the last built APK + tunnel
#   mobile/phone.sh tunnel     only (re)open the tunnel, e.g. after a USB reconnect
#   mobile/phone.sh addresses  list the server addresses to type in the app (Settings), with a reachability check
#   mobile/phone.sh record [name]  mirror the phone on the PC and record it to ~/Videos/area-demo/<name>.mp4
set -euo pipefail

MOBILE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APK="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
SERVER_PORT=8080

# A phone must be plugged in, with USB debugging allowed.
need_phone() {
  if ! adb devices | awk 'NR>1 && $2=="device"' | grep -q .; then
    echo "No phone: plug it in, unlock it and accept the USB debugging prompt." >&2
    exit 1
  fi
}

build() {
  # `android/` is generated and git-ignored: create it the first time only.
  [ -d "$MOBILE_DIR/android" ] || (cd "$MOBILE_DIR" && npx expo prebuild --platform android)
  # 14 GiB of RAM: no daemon, 2 workers and 3 GiB of heap, or the OOM killer stops java.
  (cd "$MOBILE_DIR/android" && ./gradlew assembleRelease --no-daemon --max-workers=2 \
    -Dorg.gradle.jvmargs=-Xmx3g -q)
  echo "APK: $APK"
}

install_apk() {
  need_phone
  [ -f "$APK" ] || { echo "No APK yet: run '$0 build' first." >&2; exit 1; }
  # -r keeps the app data (session, server address).
  adb install -r "$APK"
}

# Makes `localhost:<port>` on the phone reach the server of this PC through the USB cable.
# It disappears when the phone is unplugged or adb restarts: run `tunnel` again then.
tunnel() {
  need_phone
  adb reverse "tcp:$SERVER_PORT" "tcp:$SERVER_PORT"
  adb reverse --list
}

# Lists the addresses to type as "server address" in the app, and tells which ones work.
# `localhost` goes through the USB tunnel; the other ones are the IPs of this PC on its networks
# (Wi-Fi, hotspot, VPN...) and need the phone to be on the same network. They change with the network.
addresses() {
  local server_up="no" has_phone=0 line iface ip
  curl -s -o /dev/null --max-time 3 "http://localhost:$SERVER_PORT/about.json" && server_up="yes"
  adb devices | awk 'NR>1 && $2=="device"' | grep -q . && has_phone=1
  echo "Server on this PC (port $SERVER_PORT): $([ "$server_up" = yes ] && echo up || echo 'DOWN: docker compose up -d')"
  echo
  printf '%-34s %-10s %s\n' "ADDRESS TO TYPE" "NETWORK" "FROM THE PHONE"
  if [ "$has_phone" = 1 ]; then
    local tunnel_state="tunnel closed: $0 tunnel"
    adb reverse --list | grep -q "tcp:$SERVER_PORT" && tunnel_state="OK (USB tunnel open)"
    printf '%-34s %-10s %s\n' "http://localhost:$SERVER_PORT" "USB" "$tunnel_state"
  else
    printf '%-34s %-10s %s\n' "http://localhost:$SERVER_PORT" "USB" "no phone plugged in"
  fi
  # Every IPv4 of the PC, except loopback and the Docker bridges (the phone cannot reach those).
  while read -r _ iface _ ip _; do
    ip="${ip%%/*}"
    case "$iface" in lo|docker*|br-*|veth*) continue ;; esac
    local state="phone not plugged in (cannot test)"
    if [ "$has_phone" = 1 ]; then
      if adb shell "printf 'GET /about.json HTTP/1.0\r\n\r\n' | nc -w3 $ip $SERVER_PORT | head -1" 2>/dev/null | grep -q "200"; then
        state="OK"
      else
        state="not reachable (other network, or firewall)"
      fi
    fi
    printf '%-34s %-10s %s\n' "http://$ip:$SERVER_PORT" "$iface" "$state"
  done < <(ip -4 -o addr show)
}

# Mirrors the phone on the PC (you can drive it with the mouse) and records the video.
# Stop with Ctrl+C or by closing the window: the file is then finalized.
# The microphone of the PC is not recorded: add the voice-over afterwards, or use the
# screen recorder of the phone if you want to talk during the demo.
record() {
  need_phone
  command -v scrcpy >/dev/null || { echo "scrcpy is missing: sudo apt install scrcpy" >&2; exit 1; }
  local dir="$HOME/Videos/area-demo"
  local file="$dir/${1:-demo-$(date +%Y%m%d-%H%M%S)}.mp4"
  mkdir -p "$dir"
  tunnel >/dev/null
  echo "Recording to $file"
  scrcpy --record="$file" --stay-awake --no-audio
  echo "Saved: $file"
}

case "${1:-all}" in
  all)     build; install_apk; tunnel ;;
  build)   build ;;
  install) install_apk; tunnel ;;
  tunnel)  tunnel ;;
  addresses) addresses ;;
  record)  shift; record "${1:-}" ;;
  *)       echo "Usage: $0 [all|build|install|tunnel|addresses|record]" >&2; exit 2 ;;
esac
