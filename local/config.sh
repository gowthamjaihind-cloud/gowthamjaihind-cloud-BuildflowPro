# Shared settings for the local (Mac) copy of Sitetru. Sourced by the other
# scripts in this folder; not run on its own.
#
# Your data lives OUTSIDE the code folder, so git (pull, checkout, clean) can
# never touch it. Override the location with SITETRU_DATA=/some/path.
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${SITETRU_DATA:-$HOME/SitetruData}"
CURRENT="$DATA/current"      # the latest save; loaded at every start
PREVIOUS="$DATA/previous"    # the save before that, in case the latest is bad
BACKUPS="$DATA/backups"      # one copy per day, last 30 kept
LOGS="$DATA/logs"
RUN="$DATA/run"              # process ids of what start.sh launched
PROJECT_ID="demo-sitetru"    # fake project id: the local suite never reaches Google
DATABASE_ID="sitetru-india"  # the named Firestore database the app and functions use
APP_PORT=4173
KEEP_DAYS=30
SAVE_EVERY_SECONDS=900       # 15 minutes

mkdir -p "$CURRENT" "$BACKUPS" "$LOGS" "$RUN" 2>/dev/null || true
rmdir "$CURRENT" 2>/dev/null || true   # only exists once there is a real save

# firebase-tools talks to the local emulators over 127.0.0.1, but routes even
# that through a configured proxy; and a JAVA_TOOL_OPTIONS banner breaks the
# Firestore rules runtime. See scripts/emulators.sh for the full story.
clean_env() {
  unset HTTPS_PROXY HTTP_PROXY https_proxy http_proxy \
        GLOBAL_AGENT_HTTPS_PROXY GLOBAL_AGENT_HTTP_PROXY \
        npm_config_https_proxy npm_config_http_proxy JAVA_TOOL_OPTIONS _JAVA_OPTIONS
  export NO_PROXY="*"
}

is_running() {  # is_running <name>: true if the process in $RUN/<name>.pid is alive
  local f="$RUN/$1.pid"
  [ -f "$f" ] && kill -0 "$(cat "$f")" 2>/dev/null
}

hub_up() {  # the emulator hub answers once every emulator has started
  curl -s --max-time 2 --noproxy '*' "http://127.0.0.1:4400/emulators" >/dev/null 2>&1
}

# Load the saved named database into the running emulator (see save.sh for why
# it is saved separately). Prints nothing on success.
restore_named_db() {
  local dir="$CURRENT/named/$DATABASE_ID"
  [ -d "$dir" ] || return 0
  local meta; meta="$(ls "$dir"/*.overall_export_metadata 2>/dev/null | head -1)"
  [ -n "$meta" ] || { echo "Saved database is incomplete ($dir)"; return 1; }
  local res; res="$(curl -s --noproxy '*' --max-time 300 -X POST \
    "http://127.0.0.1:8080/emulator/v1/projects/$PROJECT_ID/databases/$DATABASE_ID:import" \
    -H 'content-type: application/json' \
    -d "{\"database\":\"projects/$PROJECT_ID/databases/$DATABASE_ID\",\"export_directory\":\"$meta\"}")"
  case "$res" in *error*) echo "Could not load the saved database: $res"; return 1;; esac
}
