#!/usr/bin/env bash
# Get the latest code from GitHub. Your data is not touched (it lives in
# ~/SitetruData), but a backup is taken first anyway, in case new code needs
# your data in a different shape and you want to go back.
set -euo pipefail
source "$(dirname "$0")/config.sh"
cd "$REPO"

if is_running emulators; then echo "Stop Sitetru first:  bash local/stop.sh"; exit 1; fi
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "This folder has code changes that were never committed. I won't overwrite them:"
  git status --short; exit 1
fi
if [ -d "$CURRENT" ]; then
  B="$BACKUPS/before-update-$(date +%F-%H%M)"
  cp -R "$CURRENT" "$B" && echo "Backup taken: $B"
fi
BEFORE="$(git rev-parse --short HEAD)"
git pull --ff-only
AFTER="$(git rev-parse --short HEAD)"
if [ "$BEFORE" = "$AFTER" ]; then echo "Already up to date ($AFTER)."; exit 0; fi
npm ci --no-audit --no-fund --loglevel=error
npm --prefix functions ci --no-audit --no-fund --loglevel=error
echo "Updated $BEFORE -> $AFTER. The next start rebuilds the app:  bash local/start.sh"
