#!/usr/bin/env node
// Telegram relay for the LOCAL Sitetru (started by local/start.sh).
//
// On sitetru.com, Telegram pushes each message to a public web address (a
// "webhook"). This Mac has no public address, so instead this relay asks
// Telegram for new messages ("long polling") and hands each one to the local
// server function, exactly as Telegram would have. Nothing on this Mac is
// opened to the internet.
//
// Safety: it only works with a bot that has NO webhook. The live Sitetru bot
// always has one, so if its token is put here by mistake the relay refuses and
// changes nothing; it never removes a webhook itself.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const secretFile = path.join(root, "functions", ".secret.local");
const TELEGRAM = process.env.SITETRU_TELEGRAM_API || "https://api.telegram.org"; // overridable for tests
const LOCAL_WEBHOOK = "http://127.0.0.1:5001/demo-sitetru/asia-south1/telegramWebhook";
const log = (...a) => console.log(new Date().toISOString().replace("T", " ").slice(0, 19), ...a);

function readSecrets() {
  const out = {};
  for (const line of fs.readFileSync(secretFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const s = readSecrets();
const token = s.TELEGRAM_BOT_TOKEN;
const secret = s.TELEGRAM_WEBHOOK_SECRET;
if (!token) { log("No TELEGRAM_BOT_TOKEN in functions/.secret.local; relay not started."); process.exit(0); }
if (!secret) { log("No TELEGRAM_WEBHOOK_SECRET in functions/.secret.local; run: rm functions/.secret.local && bash local/make-secrets.sh"); process.exit(1); }

const api = async (method, body, timeoutMs = 15000) => {
  const r = await fetch(`${TELEGRAM}/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return r.json();
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- start-up checks ----
let me;
try { me = await api("getMe"); } catch (e) { log("Cannot reach Telegram:", e.message, "- will retry in 60s"); await sleep(60000); process.exit(1); }
if (!me.ok) { log("Telegram rejected the bot token. Check TELEGRAM_BOT_TOKEN in functions/.secret.local."); process.exit(1); }
const info = await api("getWebhookInfo");
if (info?.result?.url) {
  log(`REFUSING: bot @${me.result.username} already sends its messages to ${new URL(info.result.url).host}.`);
  log("That is almost certainly the LIVE Sitetru bot. Using it here would take it away from your live users.");
  log("Create a separate personal bot with @BotFather and put ITS token in functions/.secret.local.");
  process.exit(1);
}
log(`Relay started for @${me.result.username}. Messages go to the local Sitetru only.`);

// ---- relay loop ----
let offset = 0;
let backoff = 1000;
for (;;) {
  let updates;
  try {
    const r = await api("getUpdates", { offset, timeout: 30, allowed_updates: ["message", "edited_message", "callback_query"] }, 40000);
    if (!r.ok) {
      if (r.error_code === 409) { log("Telegram says another program is reading this bot (409). Is a second copy running?"); await sleep(10000); continue; }
      throw new Error(r.description || "getUpdates failed");
    }
    updates = r.result;
    backoff = 1000;
  } catch (e) {
    log("Telegram not reachable:", e.message, `- retrying in ${backoff / 1000}s`);
    await sleep(backoff); backoff = Math.min(backoff * 2, 60000);
    continue;
  }
  for (const u of updates) {
    // Hand over to the local server. Only move past a message once the local
    // server has accepted it, so nothing is lost while it is restarting.
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(LOCAL_WEBHOOK, {
          method: "POST",
          headers: { "content-type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
          body: JSON.stringify(u),
          signal: AbortSignal.timeout(120000),
        });
        if (res.status === 401 || res.status === 503) { log(`Local server refused the message (${res.status}): restart Sitetru so it picks up the secret file.`); await sleep(15000); continue; }
        if (res.status >= 500 && attempt < 5) throw new Error(`local server error ${res.status}`);
        break;
      } catch (e) {
        log("Local server not reachable:", e.message, "- retrying");
        await sleep(Math.min(2000 * (attempt + 1), 30000));
      }
    }
    offset = u.update_id + 1;
  }
}
