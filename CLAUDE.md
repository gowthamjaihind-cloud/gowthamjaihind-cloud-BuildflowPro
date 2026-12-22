# Sitetru

Construction management app for Indian contractors. React 19 + Vite + Firebase, live at sitetru.com.
The owner, Gowtham, runs a construction company and does not code. Write to him in plain English,
answer first, and end each job with the exact screen or button that shows him it worked.

This repository is **public**. Never commit keys, customer names or real project data.

## Doing a job
- Take the whole problem. Before fixing a bug, list its sibling cases (other message types, screens,
  roles, edit and delete as well as create) and fix them in the same PR. One PR per symptom is what
  we are getting away from: the Telegram bot took about 14 PRs over 14-15 Nov 2026.
- Decide what "done" means before starting, as things that can be checked. State it in two lines, then go.
- If he describes a screen, sketch or drawing, ask once for the picture if it would change the work.
- Do what was asked. List other things worth doing at the end; don't do them.
- Think independently. Another agent's or bot's objection is input, not an order. Check it.
- New job, new session and new branch from `main`. Don't reuse a branch that has been squash-merged.

## How much to test
| Change | Check |
|---|---|
| Text, colour, spacing | Look at it once. No test run: the PR check runs the full suite. |
| Logic in one place | `npx vitest run <that test file>` (2 s), once |
| Any PR with logic changes, once, at the end | `npm run lint` (20-30 s), then `npm test` (70 s) |
| `functions/` | also `npm run build` in `functions/` |
| `firestore.rules`, `storage.rules`, roles, money, billing, migrations | As much as it needs, probes included |

- Don't re-run passing tests, benchmark, or compare old and new unless he asks.
- Rules probes run on the local emulator only: `scripts/role-scope-probe.mjs` and
  `scripts/rules-escalation-probe.mjs` (command at the top of each). For `storage.rules`, start
  `scripts/emulators.sh`, then `scripts/storage-rules-probe.mjs`. Never test against production.
- Report a check you could not run as "not checked". Never as passed.

## Anything people will see
Screens, PDFs, reels, landing page, bot replies:
1. Look at the rendered result yourself. No login needed: `npm run build:demo`, then serve `dist-demo`.
   UI at 390, 768, 1024 and 1440 px; 1024 is the one that breaks.
2. Use worst-case data: long names, crore-size amounts, empty lists. Clipping and overflow have needed
   separate fixes in #94, #105, #163 and #193.
3. Save screenshots or frames to files and hand them to the `fresh-critic` agent. Fix what it finds that
   is real, then stop. Two rounds at most.
4. Tell him what is still weak, and give him the PR's preview link. Send him to `<preview link>/demo` to try
   things: the main preview is connected to the **live** database, so anything saved there is real.

`DESIGN.md` is the design law. Read sections 7 and 8 before any UI change.

## Going live
- Merging to `main` deploys the website; if `functions/` changed, the backend too. Merge only on his
  explicit yes and only when the PR check is green.
- `firestore.rules`, `storage.rules` and indexes do **not** deploy on merge. After the
  merge he must run Actions > "Deploy Firestore & Storage Rules" on `main`. Until then the old rules apply.
  Tell him whenever a PR changes them.

Past deploy failures, so they don't repeat:
- Root tests run without `functions/node_modules`, Python packages or nested installs. A test that needs
  one must skip itself when it is missing (pattern: `functions/src/actions/poPdf.test.ts`).
- Demo fixture names ("Sample Villa" and others) in production code fail `verify:no-demo`.
- A test must not depend on this week's schedule or today's date.
- Workflows use `firebase-tools@latest`, which drops old Node versions. Version 16 needs Node 22, so keep
  every workflow on the same current Node.
- A new `defineSecret` with no value set blocks the whole functions deploy. Put it behind a flag, as
  WhatsApp is.

## Rules of the code
- One writer per derived field: a Cloud Function recomputes it from full history, screens only read it.
- The daily log is the source of site facts. Procurement owns vendor payments.
- Site Engineers never see money. That lock lives in three places; change them together:
  `firestore.rules` (`canSeeMoney`), `src/lib/moneyAccess.ts`, `functions/src/actions/permissions.ts`.
- GST maths exists twice and must match: `src/lib/poTax.ts`, `functions/src/shared/poTax.ts`.
- Database `sitetru-india`, region `asia-south1`, Firebase project `jewel-ledger`. Don't rename it.
- Indian money format (lakh/crore), GST, "Labour" not "Labor" in anything users read.
- Don't write Tamil copy for marketing. Leave a placeholder for the reviewer.
- Social posts follow `marketing/social/AGENT.md`. Never set a post to approved.
