#!/usr/bin/env bash
# Started by start.sh: saves every 15 minutes while the database is running.
source "$(dirname "$0")/config.sh"
while is_running emulators; do
  sleep "$SAVE_EVERY_SECONDS"
  is_running emulators && hub_up && bash "$REPO/local/save.sh" || true
done
