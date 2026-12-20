# Week 53 (28 Dec 2026 – 3 Jan 2027): month 2 begins, year-end

Status of each post: `draft` → `approved` → `posted`. Approve the week in
GitHub (Actions → Social posts → Run workflow → approve, week `2026-W53`,
posts `all`, or the numbers you want); it then posts itself at each time below.
Every asset is ready: nothing to record. `schedule.json` is what gets posted:
edit a caption there, not only here.

> **Keeping the 3-a-week pace you set for week 51?** Approve posts `1,2,5`:
> the client-report reel, the year-end checklist carousel (the save-able one)
> and the plan-a-new-site reel. All three open on a moment a contractor has
> lived. Posts 3 and 4 stay in the folder for a later week if you skip them.

Link for every post this week:
`https://sitetru.com/?utm_source=instagram&utm_medium=social&utm_campaign=2026-w53`

## What worked last week, and what changes

- **Numbers (from `performance.md`):** W49 reached 440 people, 738 reel plays,
  3 shares, 0 saves; best post **w49-5-story** ("9 PM. Third call to site").
  W50 reached 56, 103 plays, 0 saves, 0 shares, 12 followers; best post
  **w50-1-bill-check**. W51 is all zeros: **none of its posts went out.** Its
  three posts on main are still `draft` (never approved), so the account has
  been quiet since Sat 12 Dec.
- **Week 52 isn't approved yet either.** Its drafts (21–27 Dec) are still only
  on `social/2026-w52`. If you want posts this week, approve 2026-W52 before
  Mon 21 Dec, 7:30 pm. A post approved more than 12 hours after its time is
  skipped (change its `at` first).
- **No insights run on main since 14 Dec**, so there are no newer numbers, and
  profile visits, link clicks and trials are still blank for every week. We
  still can't say which post brought a trial.
- **What the numbers say (same as last week, nothing new to learn from):**
  reach fell from 440 to 56 when posts moved from "a moment on site" to "a
  feature". Zero saves in three weeks.
- **What changes because of it:**
  1. Every reel's first frame names a moment, not a feature: "Year-end. The
     client wants a report." (Mon), "The approved drawing? Somewhere in
     WhatsApp." (Wed), "Plan the job before the first lorry comes." (Sat).
  2. Hooks tied to the calendar, because that week everyone is thinking about
     it: closing the year (Mon, Tue) and starting new sites in January (Sat).
  3. One save-able post: Tuesday's 5-check year-end list asks for the save and
     a send to whoever keeps the accounts.
  4. The first founder / build-in-public post (15% of month 2 by `AGENT.md`):
     what shipped in month one, ending on a question ("What should we build
     next?") that gives you replies to answer on Sunday.
  5. Times: 7:30 pm Mon–Wed; Thu 31 Dec moves to 12:30 pm (New Year's Eve
     evening is a bad slot); no feed post on Fri 1 Jan; Sat 10:30 am stays
     (W49's best slot).
- **Month 2 by pillar** (the launch plan ended with W52): pain → fix 2 (Mon,
  Wed), site-money know-how 1 (Tue), how-to 1 (Sat), founder 1 (Thu), and the
  offer as a closing line on four of the five.
- **New in the app since last week:** nothing. No feature PRs merged since 12
  Dec (#201–#203, equipment and rate cards, are already in W52's Tuesday
  carousel). So this week uses the three guides not yet cut into reels:
  Reports, Document Vault and WBS.
- **Posted links:** W50's five posts all have links in its `schedule.json`.
  W51 has none (not posted).
- **Next Sunday, check:** 3-second hold on Monday's reel vs W50's reels, saves
  on Tuesday's carousel, replies to Thursday's "what next" question. Please add
  link clicks and trials for W49–W52 to `performance.md`.

Reels are rebuilt with `node marketing/social/cut-reel.mjs marketing/social/weeks/2026-W53/reels.json`.
Carousels with `render-carousel.mjs` on `carousel-year-end.json` and `carousel-shipped.json`.

---

## 1. Mon 28 Dec, 7:30 pm · Reel · Pain → fix · `draft`

**Asset:** `reel-reports.mp4` (26 s, 9:16, narrated, captions burned in; Reports guide 0:02–0:29). Cover: `reel-reports-cover.jpg` (20 s, the monthly report).
Headline is burned into the top of the video: **"Year-end. The client wants a report. It's already written."** (kicker: Progress reports)

**Caption**
```
Year-end. The client wants to know what got done this month. You start scrolling the WhatsApp group.

In Sitetru the report is already written from your daily logs: the daily report shows each task's progress and the logs behind it; weekly and monthly reports add up material used, labour deployed and progress on every task. Export it as a PDF or CSV and send it.

Free for 14 days, no card. Then ₹99 per project a month. Link in bio.

#constructionindia #contractor #sitemanagement #siteengineer #progressreport #civilengineering #sitetru
```
**First comment:** `How long does your monthly client report take today: an hour, an evening, or a whole Sunday?`
**Alt text:** A Sitetru screen recording of Progress Reports for a demo residence: the daily report with each task's progress and the logs behind it, then the weekly and monthly reports with material used and labour deployed, and the Export PDF and CSV buttons, with narration and captions.

---

## 2. Tue 29 Dec, 7:30 pm · Carousel · Site-money know-how · `draft`

**Asset:** `carousel-year-end-01.png` … `-08.png` (4:5, 8 slides). Screen: Cost Management → Task Costs (demo build).

**Caption**
```
The last week of December is the cheapest time to find a money problem on site. In March it costs more.

Five checks before 31 December:
1. Who you still owe: every contractor and vendor.
2. Work done but not yet billed.
3. POs only half delivered.
4. Stock on paper vs stock on site.
5. The task that went over budget.

Save this, and send it to whoever keeps your accounts.

#constructionbusiness #rabill #contractorlife #constructioncost #civilengineering #constructionindia #sitetru
```
**First comment:** `Which of the five do you usually find out about too late?`
**Alt text:** Eight slides: five site-money checks before 31 December. Who you still owe (RA bills show amount paid and outstanding, vendors carry a balance); work done but not yet billed; purchase orders only partially received; stock on paper against stock on site using the stock card; and the task that went over budget, shown in Task Costs. Ends with the 14-day free trial.

---

## 3. Wed 30 Dec, 7:30 pm · Reel · Pain → fix · `draft`

**Asset:** `reel-vault.mp4` (25.5 s, 9:16, narrated, captions burned in; Document Vault guide 0:02–0:28). Cover: `reel-vault-cover.jpg` (7 s, the document list).
Headline is burned into the top of the video: **"The approved drawing? Somewhere in WhatsApp."** (kicker: Document vault)

**Caption**
```
The approved drawing. The soil report. The signed agreement. Somewhere in a WhatsApp chat from eight months ago.

Sitetru's Document Vault keeps every file for the job in one place, as a list or a gallery of photos and drawings. Upload a file, give it a name and category, link it to a WBS task, set who can see it, and add tags so you find it later.

Free for 14 days, no card. Link in bio.

#constructionindia #contractor #builders #civilengineer #sitemanagement #constructionbusiness #sitetru
```
**First comment:** `Where is the latest drawing for your site right now: WhatsApp, email, or the engineer's laptop?`
**Alt text:** A Sitetru screen recording of the Document Vault for a demo residence: a list of the job's documents (approved plan, soil report, structural drawings, client agreement), the gallery view, then the upload window with name, category, linked WBS task, access level and tags, with narration and captions.

---

## 4. Thu 31 Dec, 12:30 pm · Carousel · Founder / build in public · `draft`

**Asset:** `carousel-shipped-01.png` … `-08.png` (4:5, 8 slides). Screen: WBS (demo build).
All five items are merged and live: #190 (actual dates, direct cost heads, Cash/Online and the invoice picker, 30 Nov), #201 and #203 (equipment, 12 Dec), #194 (Founding 100 checklist, 1 Dec). Founding 100 was already advertised in W49, so it is live; check sitetru.com still shows it on the day.

**Caption**
```
Sitetru went live on 30 November. Here's what we added in the first month, all in the app today:

1. Actual start and finish dates beside the plan in the WBS and Gantt.
2. Direct costs under heads you name, each with a statement.
3. Vendor payments marked Cash or Online, against the invoice they settle.
4. Hired equipment on the right bill: the contractor's RA bill or a direct cost head.
5. Founding 100: log 5 daily reports in your first 14 days and get 3 months free.

What should we build next? Tell us below. Happy new year from the Sitetru team.

#buildinpublic #constructiontech #constructionindia #startupindia #contractor #sitetru
```
**First comment:** `One thing you'd want Sitetru to do in 2027?`
**Alt text:** Eight slides on what Sitetru shipped in its first month: actual dates beside the plan in the WBS and Gantt, direct costs under your own heads, vendor payments marked Cash or Online against an invoice, hired equipment charged to a contractor's RA bill or a cost head, and Founding 100, with a WBS screen and a question: what should we build next?

---

## 5. Sat 2 Jan, 10:30 am · Reel · How-to · `draft`

**Asset:** `reel-plan.mp4` (28 s, 9:16, narrated, captions burned in; WBS guide 0:02–0:31). Cover: `reel-plan-cover.jpg` (8 s, the WBS).
Headline is burned into the top of the video: **"Plan the job before the first lorry comes."** (kicker: New site in January?)

**Caption**
```
New site in January? Plan it before the first lorry comes, not after.

In Sitetru the WBS is the plan for the job: phases, and the tasks inside each one, each with its own dates, progress and budget. Press Add Task, name the activity, pick its phase and location, set the planned start and finish. Then the daily logs fill it in.

Free for 14 days, no card. Then ₹99 per project a month. Link in bio.

#constructionindia #projectmanagement #civilengineering #siteengineer #construction #contractor #sitetru
```
**First comment:** `Do you plan a new site task by task, or start and sort it out as you go?`
**Alt text:** A Sitetru screen recording of the WBS for a demo residence: phases with their tasks, each with dates, progress and budget, then the Create New Task window with phase, location, parent task and planned start and finish, with narration and captions.

---

## Optional: founder reel `[you record]` (not in schedule.json)

Not needed to approve the week. Save it as `founder-reel.mp4` and ask the
weekly session to add it to a later week. It fits Thursday's build-in-public
post and the founder pillar.

**Script** (25–30 s, to camera, vertical, captions on)
1. Hook (0–3 s): "One month ago I put Sitetru live. Here's what I learned."
2. Story (3–18 s): one true thing from your trial calls or DMs (no names of people, sites or companies), and what you changed because of it.
3. Next (18–25 s): "In January I'm working on ___." Only say something you are actually building.
4. Ask (25–30 s): "Tell me what your site needs. Fourteen days free, link in bio."

[founder: Tamil line]

---

## Stories (daily)

Ready-made frames: `stories/`, with what to add to each in `stories.md`.

| Day | Story |
|---|---|
| Mon | Share reel 1 · poll: "How do you send your client progress updates? WhatsApp photos / A report / They visit site" |
| Tue | Share the year-end carousel · poll: "When do you find out a site lost money? While it's running / At the last bill / At year-end" |
| Wed | Share reel 3 · question box: "Which document do you lose most often on site?" |
| Thu | Share the what-we-shipped carousel · question box: "What should Sitetru do next?" |
| Fri | 1 Jan: "Happy new year from Sitetru" · trial link sticker (UTM link above); add today's Founding 100 spots-left only if sitetru.com shows it |
| Sat | Share reel 5 · save to highlight *Start here* |
| Sun | Answer 2–3 replies from Thursday's question box, one per frame. Never promise a date |

## Replies (use, then personalise)

- **"Price?"** → "₹99 per project a month (about ₹3 a day), or ₹990 a year.
  Free for 14 days, no card: sitetru.com. Happy to show you in a 10-minute
  call if you like."
- **"Can I send the report to my client?"** → "Yes. Daily, weekly and monthly
  progress reports come from your daily logs, and export as PDF or CSV."
- **"Who can see the documents?"** → "When you upload a file to the Document
  Vault you set its access level, link it to a WBS task and add tags."
- **"Can you build ___?"** → "Thanks, noted. I read every one of these. I
  can't promise a date, but I'll tell you if it goes in."
- **"What's Founding 100?"** → "The first 100 workspaces that log 5 daily
  reports in their first 14 days get Sitetru free for 3 months from signup,
  then the normal price. Spots left are on sitetru.com."
- **"Is my data safe?"** → "Stored on Google Cloud in India (Mumbai). Never
  sold, never used to train AI."

## After the week

The workflow writes reach, plays, saves and shares into `../../performance.md`
on Sunday. Add profile visits, link clicks and trials by hand.
