#!/usr/bin/env bash
# Save the running local database to disk, safely:
#   1. export to a temporary folder,
#   2. only if that worked, the old save becomes "previous" and the new one "current",
#   3. once a day, also copy it into backups/ (last 30 days kept).
# A failed or interrupted save never damages the last good one.
set -euo pipefail
source "$(dirname "$0")/config.sh"
cd "$REPO"
exec 3>&1 >>"$LOGS/save.log" 2>&1
# Each result goes to the log, and to the screen when run by hand.
say() { echo "$(date '+%F %T') $*"; [ -t 3 ] && echo "$*" >&3; return 0; }

hub_up || { say "not running, nothing to save"; exit 1; }
TMP="$DATA/.saving"
rm -rf "$TMP"
( clean_env; firebase emulators:export "$TMP" --project "$PROJECT_ID" --force ) >/dev/null
[ -f "$TMP/firebase-export-metadata.json" ] || { say "save FAILED: export produced nothing"; exit 1; }

# firebase-tools saves only Firestore's DEFAULT database, and Sitetru keeps
# everything in the NAMED database "sitetru-india". Save that one separately,
# straight from the Firestore emulator. Without this, a save looks fine and
# holds no projects at all.
mkdir -p "$TMP/named"
RES="$(curl -s --noproxy '*' --max-time 300 -X POST \
  "http://127.0.0.1:8080/emulator/v1/projects/$PROJECT_ID:export" \
  -H 'content-type: application/json' \
  -d "{\"database\":\"projects/$PROJECT_ID/databases/$DATABASE_ID\",\"export_directory\":\"$TMP/named\"}")"
OUT="$(ls -d "$TMP/named"/firestore_export_* 2>/dev/null | head -1)"
if [ -z "$OUT" ] || ! ls "$OUT"/*.overall_export_metadata >/dev/null 2>&1; then
  say "save FAILED: could not save the $DATABASE_ID database: $RES"; exit 1
fi
mv "$OUT" "$TMP/named/$DATABASE_ID"

# Guard: a save far smaller than the last one usually means the data failed to
# load, not that you deleted half your records. Keep it aside instead of
# replacing the good save. (bash local/save.sh --force accepts it.)
size_kb() { du -sk "$1" 2>/dev/null | awk '{print $1}'; }
if [ "${1:-}" != "--force" ] && [ -d "$CURRENT/named/$DATABASE_ID" ]; then
  OLD="$(size_kb "$CURRENT/named/$DATABASE_ID")"; NEW="$(size_kb "$TMP/named/$DATABASE_ID")"
  if [ "${OLD:-0}" -gt 64 ] && [ "$((NEW * 2))" -lt "$OLD" ]; then
    KEPT="$DATA/suspicious-save-$(date +%F-%H%M%S)"
    mv "$TMP" "$KEPT"
    say "save NOT applied: new data is ${NEW} KB vs ${OLD} KB last time. Kept aside in $KEPT; your last good save is unchanged."
    exit 1
  fi
fi

rm -rf "$PREVIOUS"
[ -d "$CURRENT" ] && mv "$CURRENT" "$PREVIOUS"
mv "$TMP" "$CURRENT"

TODAY="$(date +%F)"
if [ ! -d "$BACKUPS/$TODAY" ]; then
  cp -R "$CURRENT" "$BACKUPS/$TODAY"
  # Keep the newest $KEEP_DAYS daily backups (dated names sort by date).
  ls -1d "$BACKUPS"/20??-??-?? 2>/dev/null | sort -r | tail -n +$((KEEP_DAYS + 1)) | while read -r old; do rm -rf "$old"; done
fi
say "saved"
