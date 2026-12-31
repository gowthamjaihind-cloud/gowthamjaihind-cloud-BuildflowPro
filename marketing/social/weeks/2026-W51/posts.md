# Week 51 (14 – 20 Dec 2026): proof and how-to

> **Trimmed to 3 posts (12 Dec review).** After launch week reached 440 people and week 50 only 28,
> the plan shifts effort to direct outreach. Kept the three that open on a problem a contractor has
> lived: the week-log reel (Mon 14), the day-on-site carousel (moved to Wed 16), the first-project
> reel (Sat 19). The lump-sum reel and the "new in Sitetru" carousel stay below and in the folder,
> unscheduled, for a later week.


Status of each post: `draft` → `approved` → `posted`. Approve the week in
GitHub (Actions → Social posts → Run workflow → approve, week `2026-W51`,
posts `all`); it then posts itself at each time below. Every asset is ready:
nothing to record. `schedule.json` is what gets posted: edit a caption there,
not only here.

Link for every post this week:
`https://sitetru.com/?utm_source=instagram&utm_medium=social&utm_campaign=2026-w51`

## What worked last week, and what changes

- **Week 49 numbers (from `performance.md`):** reach 373, reel plays 592,
  3 shares, 0 saves, 11 followers. Best post: **w49-5-story** (Sat 10:30 am,
  the "9 PM. Third call to site" reel with the Founding 100 line). All six W49
  posts went out; links are in W49's `schedule.json`. Profile visits, link
  clicks and trials are blank, so we can't yet say which post brought trials.
- **The W50 row is all zeros** because the Sunday insights run (6 Dec) wrote
  it before W50's first post (Mon 7 Dec). Ignore it; W50's real numbers come
  next Sunday.
- **What changes because of it:**
  1. The best post opened on a moment ("9 PM. Third call to site"), not a
     feature. This week's hooks do the same: "Saturday night. Six days not
     logged", "9 am, a cement lorry", "Three sites. Three WhatsApp groups".
  2. It carried the Founding 100 offer. Posts 1, 2 and 5 end on Founding 100
     (log 5 daily reports in 14 days → 3 months free); the reels in this week
     all show exactly how to log reports, which is what unlocks it.
  3. Zero saves: Tuesday's carousel is a save-able "day on site" walkthrough
     and asks for the save and a send to the site engineer.
  4. Saturday 10:30 am stays (the best slot last week).
- **Follows the launch plan, week 3 (proof and how-to):** three guide reels
  (Daily logs: a whole week in one go; Labour: lump sums; Getting started)
  and "A day on site in Sitetru". Procurement was planned too, but W50 already
  has the procurement reel (bill check), so Saturday is Getting started, the
  first step of a trial. The weekend Live is the founder's call (see the end).
- **New in the app since last week (#190, merged 30 Nov):** actual dates
  beside the plan in the WBS and Gantt; direct costs with heads and a
  statement; Cash/Online and an invoice picker on vendor payments. Thursday's
  carousel. (#193–#198 were fixes, the Founding 100 site and the operator
  panel: nothing new to post.)
- **Next Sunday, check:** saves on Tuesday's carousel, 3-second hold on
  Monday's reel vs W50's reels, and comments on Thursday's "what next" ask.
  Please fill in link clicks and trials in `performance.md`: without them
  week 52 can only optimise for reach.

Reels are rebuilt with `node marketing/social/cut-reel.mjs marketing/social/weeks/2026-W51/reels.json`.
Carousels with `render-carousel.mjs` on `carousel-day-on-site.json` and `carousel-new.json`.

---

## 1. Mon 14 Dec, 7:30 pm · Reel · Pain → fix / How-to · `draft`

**Asset:** `reel-week-log.mp4` (24 s, 9:16, narrated, captions burned in, screen zoomed in; Daily Logs guide 0:37–1:01). Cover: `reel-week-log-cover.jpg` (1 s).
Headline is burned into the top of the video: **"Missed a week of daily logs? Catch up in one go."**

**Caption**
```
Saturday night. Six days of site work, not one of them logged.

In Sitetru, choose A whole week. Enter Monday's labour, materials and equipment, copy it to the rest of the week, then change only the days that were different. A lump sum takes its own amount each day.

Save, and every day becomes its own daily log, counted in stock, cost and the contractor's RA bill.

Founding 100: log 5 daily reports in your first 14 days and get 3 months free. Link in bio.

#constructionindia #sitemanagement #siteengineer #civilengineering #contractorlife #dailyreport #sitetru
```
**First comment:** `How many days behind is your site diary right now? Be honest.`
**Alt text:** A Sitetru screen recording of Log a Week's Work: Monday's labour entered as masons and helpers, copied to the rest of the week, with spoken narration and captions.

---

## 2. Tue 15 Dec, 7:30 pm · Carousel · How-to / Pain → fix · `draft`

**Asset:** `carousel-day-on-site-01.png` … `-09.png` (4:5, 9 slides). Screens: goods receipt, daily log, reports (demo build).

**Caption**
```
9 am, a cement lorry. 1 pm, the slab. 6 pm, the day's report. 8 pm, you read it instead of calling three people.

One site's day in Sitetru: deliveries recorded against the PO, material used logged against the task, and the site engineer's report sent from Telegram in Tamil or English.

Save this and send it to the person who runs your site.

#constructionindia #sitesupervisor #siteengineer #constructionbusiness #builders #civilengineer #sitetru
```
**First comment:** `What time does your day on site really start: 7, 8 or 9?`
**Alt text:** Nine slides following one site's day in Sitetru: 9 am a cement delivery recorded against its purchase order, 1 pm material used logged against the task, 6 pm the site engineer's report sent from Telegram, 8 pm the owner reads the dashboard and reports, ending with the Founding 100 offer.

---

## 3. Wed 16 Dec, 7:30 pm · Reel · How-to (Labour guide) · `draft`

**Asset:** `reel-lump-sum.mp4` (23 s, 9:16, narrated, captions burned in, zoomed on the rate card; Labour guide 0:11–0:33). Cover: `reel-lump-sum-cover.jpg` (13 s, the Rate Card).
Headline is burned into the top of the video: **"Scaffolding costs something different every day."**

**Caption**
```
Masons and helpers have a rate. Scaffolding doesn't. It costs something different every time.

In Sitetru each labour contractor has a rate card: a rate for each role, and the headcounts in the daily logs are priced with it. Work paid as a whole can be a lump sum, and you enter its amount in each daily log.

Both end up on the contractor's RA bill.

Free for 14 days, no card. Link in bio.

#labourcontractor #rabill #constructionindia #civilengineering #contractorlife #scaffolding #sitetru
```
**First comment:** `What do you pay as a lump sum on your sites: scaffolding, shuttering, something else?`
**Alt text:** A Sitetru screen recording of Labour rates: a demo labour contractor's rate card, then the Rate Card form switching from per head to lump sum, with narration and captions.

---

## 4. Thu 17 Dec, 7:30 pm · Carousel · Founder / build in public (new features) · `draft`

**Asset:** `carousel-new-01.png` … `-07.png` (4:5, 7 slides). Screen: cost management (demo build).

**Caption**
```
New in Sitetru, for the money side of the site.

1. The WBS and the Gantt show when a task really started and finished, beside the plan.
2. Direct costs by your own heads: diesel, security, site expenses.
3. A direct cost statement with a running total, export to CSV or PDF.
4. Every vendor payment marked cash or online, paid against the bill it settles.

What should we build next? Tell me in the comments.

#constructionindia #contractor #projectmanagement #constructionbusiness #buildinpublic #sitetru
```
**First comment:** `Which one would you use first: actual dates, cost heads, or cash/online payments?`
**Alt text:** Seven slides on what is new in Sitetru: actual dates beside planned dates in the WBS and Gantt, direct costs grouped by heads such as diesel and security, a direct cost statement with a running total and export, and vendor payments marked cash or online against the bill they settle.

---

## 5. Sat 19 Dec, 10:30 am · Reel · How-to / Offer · `draft`

**Asset:** `reel-first-project.mp4` (21 s, 9:16, narrated, captions burned in; Getting Started guide 0:03–0:23). Cover: `reel-first-project-cover.jpg` (1 s).
Headline is burned into the top of the video: **"Three sites. Three WhatsApp groups. Or one screen."**

**Caption**
```
Three sites. Three WhatsApp groups. Or one screen.

Sign in to Sitetru and every project your company runs is there, with how far along each one is. Press Add Project, give it a name, and it's ready. Open it, and everything for that job lives in one place.

Founding 100: the first 100 workspaces that log 5 daily reports in their first 14 days get 3 months free. Spots left are live on sitetru.com. Link in bio.

#constructionindia #contractor #sitemanagement #builders #civilengineering #constructionbusiness #sitetru
```
**First comment:** `How many sites are you running right now?`
**Alt text:** A Sitetru screen recording of the portfolio with three demo projects and the Add Project button, then a project dashboard with phase progress, with narration and captions.

---

## Optional: founder reel `[you record]` (not in schedule.json)

Not needed to approve the week. Save it as `founder-reel.mp4` and ask the
weekly session to add it to a later week.

**Script** (25–30 s, to camera, vertical, captions on)
1. Hook (0–3 s): "Most site diaries are three days behind. Mine was a week."
2. Story (3–15 s): your own example of filling in a week of logs from memory on a Saturday. Keep site and contractor names out.
3. Fix (15–25 s): "Now the site engineer sends the day from Telegram, and if a week slips, I enter it in one go."
4. Ask (25–30 s): "Founding 100: log five reports in your first two weeks, get three months free. Link in bio."

[founder: Tamil line]

**Optional weekend walkthrough (launch plan week 3):** a 30-minute Live, Sun
20 Dec 11 am: "Set up your first project", on the demo workspace only. Announce
it in Friday's story if you're doing it.

---

## Stories (daily, 2 frames)

Ready-made frames: `stories/`, with what to add to each in `stories.md`.

| Day | Story |
|---|---|
| Mon | Share reel 1 · poll: "Is your site diary up to date today? Yes / A few days behind / What diary?" |
| Tue | Share the day-on-site carousel · question box: "What's the first thing you check on site every morning?" |
| Wed | Share reel 3 · poll: "How do you pay scaffolding? Per day / Lump sum / Per sq ft" |
| Thu | Share the new-features carousel · cost management screen |
| Fri | Founding 100 frame with **today's** spots-left number from sitetru.com · link sticker to the trial (UTM link above) |
| Sat | Share reel 5 · save to highlight *Start here* |
| Sun | Answer 2–3 replies from Tuesday's question box, one per frame |

## Replies (use, then personalise)

- **"Price?"** → "₹99 per project a month (about ₹3 a day), or ₹990 a year.
  Free for 14 days, no card: sitetru.com. Happy to show you in a 10-minute
  call if you like."
- **"What's Founding 100?"** → "The first 100 workspaces that log 5 daily
  reports in their first 14 days get Sitetru free for 3 months from signup,
  then the normal price. Spots left are on sitetru.com."
- **"My engineer won't use an app."** → "They don't need to. They send the
  day's work to the Sitetru bot on Telegram, in Tamil or English, and it
  becomes the daily log."
- **"Can I enter old days?"** → "Yes. Choose A whole week, enter one day, copy
  it to the rest and change only what was different."
- **"Does it do scaffolding / shuttering contracts?"** → "Yes, as a lump sum:
  you enter the amount in each daily log, so it can be different every day.
  It lands on that contractor's RA bill."
- **"Is my data safe?"** → "Stored on Google Cloud in India (Mumbai). Never
  sold, never used to train AI."

## After the week

The workflow writes reach, plays, saves and shares into `../../performance.md`
on Sunday. Add profile visits, link clicks and trials by hand. The weekly
session uses them to plan week 52 (launch plan week 4: convert).
