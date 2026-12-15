#!/usr/bin/env bash
# Read-only check of what the local Sitetru needs. Installs nothing.
#   bash local/doctor.sh          full report
#   bash local/doctor.sh --quiet  print only problems (used by start.sh)
QUIET="${1:-}"
ok=0
say()  { [ "$QUIET" = "--quiet" ] || echo "  OK   $1"; }
bad()  { echo "  FIX  $1"; ok=1; }

v() { "$@" 2>&1 | head -1; }
command -v git  >/dev/null && say "git $(git --version | awk '{print $3}')" || bad "git missing: run  xcode-select --install"
command -v curl >/dev/null && say "curl" || bad "curl missing"
if command -v node >/dev/null; then
  NV="$(node -v)"; [ "${NV#v22.}" != "$NV" ] && say "node $NV" || bad "node is $NV, need 22: run  fnm install 22 && fnm default 22"
else bad "node missing: run  brew install fnm  then  fnm install 22"; fi
if command -v java >/dev/null && java -version >/dev/null 2>&1; then
  JV="$(java -version 2>&1 | grep -i version | head -1 | sed -E 's/.*version "([0-9]+).*/\1/')"
  [ "${JV:-0}" -ge 11 ] 2>/dev/null && say "java $JV" || bad "java $JV is too old, need 11+: run  brew install openjdk@21"
else bad "java missing (the local database needs it): run  brew install openjdk@21  (then the symlink line brew prints)"; fi
if command -v firebase >/dev/null; then
  FV="$(firebase --version 2>/dev/null | tail -1)"; [ "${FV%%.*}" = "14" ] && say "firebase-tools $FV" || bad "firebase-tools is $FV, need 14: run  npm i -g firebase-tools@14"
else bad "firebase-tools missing: run  npm i -g firebase-tools@14"; fi
exit $ok
