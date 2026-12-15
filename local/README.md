# Sitetru on your Mac (personal, local copy)

A private copy of Sitetru that runs entirely on this Mac, with its own local
database. sitetru.com is not affected and nothing here reaches it, apart from
the one-time **read-only** copy of your own company's data (step 4).

| What | Where |
|---|---|
| The app | http://localhost:4173 |
| Database admin (view/edit raw records) | http://localhost:4000 |
| Your data, saves and backups | `~/SitetruData` (outside the code folder) |
| Secrets you fill in (bot token, Gemini key) | `functions/.secret.local` (never committed) |

Your data is saved every 15 minutes, again when you stop, and copied to
`~/SitetruData/backups/` once a day (last 30 days kept). If the Mac loses power
you lose at most the last 15 minutes of entries.

---

## 1. One-time install

Open **Terminal** (Cmd+Space, type Terminal). Paste each block, press Enter,
and wait for it to finish before the next.

Apple's developer tools (includes git):

```bash
xcode-select --install
```

Homebrew (the Mac package manager). It asks for your Mac password; at the end
it prints two "Next steps" lines: run them.

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Node 22 (through fnm, a version manager), Java and the Google Cloud CLI:

```bash
brew install fnm openjdk@21 && brew install --cask google-cloud-sdk
```

```bash
echo 'eval "$(fnm env --use-on-cd --shell zsh)"' >> ~/.zshrc && echo 'export PATH="$(brew --prefix)/opt/openjdk@21/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
```

```bash
fnm install 22 && fnm default 22
```

Firebase tools (version 14, which runs the local database):

```bash
npm i -g firebase-tools@14
```

## 2. Get the code

```bash
mkdir -p ~/Projects && cd ~/Projects && git clone https://github.com/gowthamjaihind-cloud/gowthamjaihind-cloud-BuildflowPro.git sitetru && cd sitetru
```

Until these local scripts are merged into `main`, use the branch that has them:

```bash
git checkout claude/intelligent-carson-007wl2
```

Check everything is in place (read-only, installs nothing). Every line should say OK:

```bash
bash local/doctor.sh
```

## 3. First start

```bash
cd ~/Projects/sitetru && bash local/start.sh
```

The first start installs packages and builds the app (a few minutes). Later
starts take about 30 seconds. Open http://localhost:4173. The database is
empty until step 4.

## 4. Copy your projects from sitetru.com (one time)

This **reads** your company's data from live Sitetru and loads it into the
local database. Nothing on sitetru.com is changed.

a) Sign in to Google on this Mac with the account that owns the Firebase
project. A browser window opens; click Allow.

```bash
gcloud auth application-default login
```

```bash
gcloud auth application-default set-quota-project jewel-ledger
```

b) Read your company from live (put your Sitetru login email in place of the example):

```bash
node local/copy-from-sitetru.mjs export --email you@example.com
```

It prints counts (projects, POs, logs, files). **Compare them with what you
see on sitetru.com.** It also prints the next command, which looks like this:

```bash
node local/copy-from-sitetru.mjs load ~/SitetruData/copies/<the folder it printed>
```

c) It asks you to choose a **new local password**. It's typed hidden, used
only on this Mac, and your sitetru.com password is unchanged. Then save straight away:

```bash
bash local/save.sh
```

d) Open http://localhost:4173 and click **Sign in**. Use **email and password**
(your Sitetru email plus the local password), not "Continue with Google".

What changes in the local copy:

- Your company is marked "internal", so there's no trial, paywall or billing locally.
- Telegram and WhatsApp links are cleared, so you relink to your personal bot (step 5).
- Team members come across as names only and cannot log in.
- From now on the two copies are separate: entries on one do not appear on the other.

## 5. Your personal Telegram bot (optional)

**Never use the live Sitetru bot's token here.** A bot delivers to one place
only, so your users would stop getting replies. (The relay checks for this and
refuses.)

1. In Telegram, message **@BotFather**, send `/newbot`, and choose a name and a
   username that's hard to guess. BotFather replies with a token.
2. Open the secrets file:
   ```bash
   open -e ~/Projects/sitetru/functions/.secret.local
   ```
   Paste the token after `TELEGRAM_BOT_TOKEN=`. Optionally paste your own
   Gemini API key after `GEMINI_API_KEY=` (for invoice photos, work reports
   and AI help). Save and close. Never paste these into a chat.
3. Restart:
   ```bash
   bash local/stop.sh && bash local/start.sh
   ```
   The start message should say `Telegram bot: on`.
4. In the local app, open Telegram settings, create a link code and open it in
   Telegram (or send `/link CODE` to your bot).

To check it: send `/help` to your bot and it should answer. If not, read the log:

```bash
tail -20 ~/SitetruData/logs/telegram.log
```

Notes:

- Only chats linked through a code made in the app get a response. Anyone else gets "not linked".
- The bot answers only while the Mac is on and Sitetru is running. Telegram keeps unanswered messages for about 24 hours.
- The scheduled daily reminders (log and plan) do not run in the local copy.

## Day to day

| Do this | Command |
|---|---|
| Start | `bash local/start.sh` |
| Stop (saves first) | `bash local/stop.sh` |
| Save right now | `bash local/save.sh` |
| Check the tools | `bash local/doctor.sh` |
| Get the latest code (backs up first) | `bash local/stop.sh && bash local/update.sh && bash local/start.sh` |

Run the commands from `~/Projects/sitetru`. If a window says "command not
found", run `cd ~/Projects/sitetru` first.

## Backups and restoring

- `~/SitetruData/current`: the latest save (loaded at every start)
- `~/SitetruData/previous`: the save before that
- `~/SitetruData/backups/YYYY-MM-DD`: one per day, last 30 days
- `~/SitetruData/backups/before-update-*`: taken by `update.sh`

Turn on **Time Machine** too (System Settings, General, Time Machine) so a copy
lives off this Mac.

To go back to a backup (replace the date with the one you want):

```bash
bash local/stop.sh
```

```bash
mv ~/SitetruData/current ~/SitetruData/current-replaced-$(date +%F-%H%M) && cp -R ~/SitetruData/backups/2026-12-15 ~/SitetruData/current
```

```bash
bash local/start.sh
```

**If a save is refused** ("save NOT applied ... Kept aside"): the new data was
less than half the size of the last save, which usually means something failed
to load. Your last good save is untouched. If you really did delete a lot,
accept it with `bash local/save.sh --force`.

## Safety notes

- The local database has no real security of its own, so it listens only on this Mac (127.0.0.1).
- The copied data is real business data. Keep a login password on the Mac, and turn on FileVault (System Settings, Privacy & Security).
- `~/SitetruData` and `functions/.secret.local` are never part of git. The GitHub repo is public, so never copy them into the code folder.
