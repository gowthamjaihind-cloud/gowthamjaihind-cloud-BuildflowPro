#!/usr/bin/env bash
# Create functions/.secret.local: the local server's secrets. Gitignored, and
# readable only by your Mac user. You fill in the values yourself in a text
# editor; never paste them into a chat.
set -euo pipefail
source "$(dirname "$0")/config.sh"
F="$REPO/functions/.secret.local"
if [ -f "$F" ]; then echo "$F already exists; leaving it alone."; exit 0; fi
WEBHOOK_SECRET="$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')"
umask 077
cat >"$F" <<SECRETS
# Sitetru LOCAL copy: secrets for the local server. This file stays on this Mac
# (it is gitignored). Put a value after the = sign; leave it blank to keep that
# feature off. Then restart: bash local/stop.sh && bash local/start.sh
#
# Your PERSONAL bot's token from @BotFather. NOT the live Sitetru bot's token.
TELEGRAM_BOT_TOKEN=
# Made for you; links the relay to the local server. No need to change it.
TELEGRAM_WEBHOOK_SECRET=$WEBHOOK_SECRET
# Optional: your own Gemini API key, for invoice photos, work reports and AI help.
GEMINI_API_KEY=
# WhatsApp stays off locally. Leave these blank.
WHATSAPP_APP_SECRET=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_TOKEN=
WHATSAPP_VERIFY_TOKEN=
SECRETS
chmod 600 "$F"
echo "Created $F"
