#!/usr/bin/env bash
# Save your data, then stop everything start.sh launched.
#   bash local/stop.sh            save, then stop
#   bash local/stop.sh --no-save  stop without saving (only if a save is failing)
set -uo pipefail
source "$(dirname "$0")/config.sh"
cd "$REPO"

if [ "${1:-}" != "--no-save" ] && hub_up; then
  bash local/save.sh || { echo "Save failed, so I have NOT stopped the database (your latest entries are still in it). See $LOGS/save.log"; exit 1; }
fi

stop_one() {  # stop_one <name> <signal>
  local f="$RUN/$1.pid"
  [ -f "$f" ] || return 0
  local pid; pid="$(cat "$f")"
  if kill -0 "$pid" 2>/dev/null; then
    kill "-$2" "$pid" 2>/dev/null
    for i in $(seq 1 30); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null
  fi
  rm -f "$f"
}
stop_one telegram TERM
stop_one autosave TERM
stop_one app TERM
stop_one emulators INT   # INT = the emulators' own clean shutdown
# Leftovers from a crash: the database's Java processes and the app server.
pkill -f "cloud-firestore-emulator" 2>/dev/null || true
pkill -f "local/serve.mjs" 2>/dev/null || true
echo "Sitetru (local) stopped."
