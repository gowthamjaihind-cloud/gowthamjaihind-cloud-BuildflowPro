# Founding 100: brief for the app session

Decided by the founder on 1 Dec 2026. Build in `src/` and `functions/`; the
social agent advertises it only once it is live.

## The offer
- The first 100 workspaces that **apply** get Sitetru free for **3 months**
  from signup. After that, the normal price (₹99 per project a month, or
  ₹990 a year). No card at signup, as today.
- The free months are **earned**: the workspace starts on the normal 14-day
  trial. When it has **5 daily logs within its first 14 days** (any user, app
  or Telegram), the trial is extended to 3 months from signup and the
  workspace becomes a Founding member. If not, the trial ends as usual and
  the spot goes back to the pool.
- A feedback call is **not** required.

## Landing page
- "Founding 100" section: the offer in one line, how it is earned (5 daily
  logs in 14 days), and an **Apply** button.
- **Spots-left counter, from real data**: 100 minus the Founding members
  (workspaces that met the 5-log rule). Never a made-up or padded number. If
  the server can't be reached, hide it rather than show a guess.
- When 100 are taken: hide the offer, show the normal trial.

## Application (4 questions, before or right after signup)
1. How many live sites do you run? (1, 2–5, 6+)
2. City
3. Your role (owner, contractor, PMC, site engineer)
4. "We'll ask for quick feedback inside the app a few times. OK?" (yes/no)

## Getting active (the reason people stop is an empty dashboard)
- In-app checklist for Founding applicants: create your first site → invite
  your site engineer / connect Telegram → first daily log → 5 logs (shows
  "3 of 5 logs, 9 days left").
- On day 5 with fewer than 2 logs, show a nudge to the owner: "Your site
  engineer hasn't logged yet. Send them the Telegram link?" with the link.

## Automated feedback (AI, in the app; no phone calls)
Use the existing help chat and Gemini. At each moment below, the chat opens
with a short **feedback conversation**: 2–3 questions, one follow-up when an
answer is vague, skippable, and never more than once a day.

| When | Ask |
|---|---|
| Day 3 | What were you hoping Sitetru would fix? Anything confusing so far? |
| Day 10 | What do you use most? What's missing for your sites? |
| Day 30 | Would you be disappointed if Sitetru disappeared? (very / somewhat / not) Why? |
| Day 80 (before paying) | Will you continue at ₹99 per project a month? If not, why? |
| No activity for 7 days | One question: what made you stop? (options + free text) |
| On cancel | Same exit question |

Store each answer with the workspace id, day and usage at that moment (logs,
sites, users). Gemini writes a one-line summary and a tag (missing feature /
confusing / price / not for us / bug / praise).

## Operator view (for the founder)
- Founding list: workspace, applied date, logs so far, days left to unlock,
  member yes/no, last active.
- Feedback inbox: every answer with its tag and summary, newest first, and
  a weekly roll-up: top 5 requests, top 3 reasons people stopped.

## Rules
- Quotes from feedback appear in marketing **only** with written permission,
  recorded in `marketing/social/consents.md`.
- No automated phone calls or WhatsApp blasts.
