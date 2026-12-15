#!/usr/bin/env bash
# Start the local Sitetru: the local database (Firebase emulators) with your
# saved data, the app, 15-minute auto-save, and the Telegram relay if a bot
# token is set. Safe to run twice: it says so if already running.
set -euo pipefail
source "$(dirname "$0")/config.sh"
cd "$REPO"

if is_running emulators; then
  echo "Sitetru is already running: http://localhost:$APP_PORT"
  exit 0
fi

# A crash can leave part of the old database running and holding its ports.
for port in 4000 4400 5001 8080 9099 9199 $APP_PORT; do
  if (echo >"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Port $port is still in use (probably left over from a crash)."
    echo "Run  bash local/stop.sh  and try again. If it persists, restart the Mac."
    exit 1
  fi
done

bash local/doctor.sh --quiet || { echo "Fix the items above, then run this again."; exit 1; }

# Dependencies, then builds. A build is redone only when the code changed
# (keyed on the git commit), so a normal start takes seconds.
[ -d node_modules ] || { echo "Installing app packages (first run only)..."; npm ci --no-audit --no-fund --loglevel=error; }
[ -d functions/node_modules ] || { echo "Installing server packages (first run only)..."; npm --prefix functions ci --no-audit --no-fund --loglevel=error; }
HEAD_SHA="$(git rev-parse HEAD)"
if [ "$(cat functions/lib/.built-from 2>/dev/null || true)" != "$HEAD_SHA" ]; then
  echo "Building server code..."
  npm --prefix functions run build >"$LOGS/build-functions.log" 2>&1 || { tail -20 "$LOGS/build-functions.log"; exit 1; }
  echo "$HEAD_SHA" > functions/lib/.built-from
fi
if [ "$(cat dist-emulators/.built-from 2>/dev/null || true)" != "$HEAD_SHA" ]; then
  echo "Building the app (about a minute)..."
  npm run build:emulators >"$LOGS/build-app.log" 2>&1 || { tail -20 "$LOGS/build-app.log"; exit 1; }
  echo "$HEAD_SHA" > dist-emulators/.built-from
fi
[ -f functions/.secret.local ] || bash local/make-secrets.sh

# The local database, loading the last save if there is one.
IMPORT=()
if [ -f "$CURRENT/firebase-export-metadata.json" ]; then
  IMPORT=(--import "$CURRENT")
  echo "Loading your data from the last save ($(date -r "$CURRENT/firebase-export-metadata.json" '+%d %b %Y %H:%M'))..."
else
  echo "No saved data yet: starting with an empty database."
fi
echo "Starting the local database..."
( clean_env; nohup bash scripts/emulators.sh ${IMPORT[@]+"${IMPORT[@]}"} >"$LOGS/emulators.log" 2>&1 & echo $! >"$RUN/emulators.pid" )

for i in $(seq 1 120); do
  hub_up && break
  if ! is_running emulators; then echo "The local database failed to start. Last lines of the log:"; tail -25 "$LOGS/emulators.log"; exit 1; fi
  sleep 1
done
hub_up || { echo "The local database did not come up within 2 minutes. See $LOGS/emulators.log"; exit 1; }
# Wait for the functions to finish loading (they register after the hub).
for i in $(seq 1 60); do grep -q "All emulators ready" "$LOGS/emulators.log" && break; sleep 1; done
if ! restore_named_db; then
  echo "Stopping WITHOUT saving, so the good save on disk is not overwritten by an empty database."
  bash local/stop.sh --no-save; exit 1
fi
if grep -q "rules runtime error" "$LOGS/emulators.log"; then
  echo "WARNING: the security-rules engine crashed (see $LOGS/emulators.log). Stopping."
  bash local/stop.sh --no-save; exit 1
fi

( APP_PORT="$APP_PORT" nohup node local/serve.mjs >"$LOGS/app.log" 2>&1 & echo $! >"$RUN/app.pid" )
( nohup bash local/autosave-loop.sh >>"$LOGS/autosave.log" 2>&1 & echo $! >"$RUN/autosave.pid" )

if grep -Eq '^TELEGRAM_BOT_TOKEN=.+' functions/.secret.local; then
  ( nohup node local/telegram-relay.mjs >>"$LOGS/telegram.log" 2>&1 & echo $! >"$RUN/telegram.pid" )
  TG="on (log: $LOGS/telegram.log)"
else
  TG="off (no bot token in functions/.secret.local)"
fi

for i in $(seq 1 20); do curl -s --max-time 1 --noproxy '*' "http://127.0.0.1:$APP_PORT" >/dev/null && break; sleep 0.5; done

cat <<MSG

Sitetru (local) is running.
  App:            http://localhost:$APP_PORT
  Database admin: http://localhost:4000
  Auto-save:      every $((SAVE_EVERY_SECONDS / 60)) minutes to $CURRENT
  Telegram bot:   $TG
Stop it with:   bash local/stop.sh
MSG
