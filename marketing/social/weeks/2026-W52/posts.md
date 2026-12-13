# Week 52 (21 – 27 Dec 2026): convert

Status of each post: `draft` → `approved` → `posted`. Approve the week in
GitHub (Actions → Social posts → Run workflow → approve, week `2026-W52`,
posts `all`, or the numbers you want); it then posts itself at each time below.
Every asset is ready: nothing to record. `schedule.json` is what gets posted:
edit a caption there, not only here.

> **Keeping the 3-a-week pace you set for week 51?** Approve posts `1,4,5`:
> the "what ₹99 replaces" reel, the FAQ carousel and the client-link reel. All
> three open on a problem a contractor has lived and all three point at the
> trial, which is what this week is for. Posts 2 and 3 stay in the folder for a
> later week if you skip them.

Link for every post this week:
`https://sitetru.com/?utm_source=instagram&utm_medium=social&utm_campaign=2026-w52`

## What worked last week, and what changes

- **Numbers (from `performance.md`):** week 49 reached 440 people, 738 reel
  plays, 3 shares, 0 saves; best post **w49-5-story** ("9 PM. Third call to
  site"). Week 50 reached **28**, 70 plays, 0 saves, 0 shares, 12 followers;
  best post **w50-1-bill-check**. All five W50 posts went out (links in W50's
  `schedule.json`), but the W50 row was written on Fri 11 Dec, before Saturday's
  RA bills reel, so it is a little low. Week 51 hasn't started; its posts are
  still `draft`. Today's Sunday insights run (4:45 pm IST) had not written
  anything when this was drafted.
- **Still blank:** profile visits, link clicks, trials. Without them we can
  only say which posts reached people, not which ones brought trials.
- **What the numbers say:** reach fell from 440 to 28 when posts moved from
  "a moment on site" (the 9 pm call) to "a feature" (bill check, GST, stock
  card, roles). Zero saves in two weeks.
- **What changes because of it:**
  1. Every reel opens on the moment, not the feature: "The diary. The 9 pm
     calls. The Sunday spreadsheet." (Mon), "Find the task eating your budget
     before the last bill" (Wed), "Client wants site photos again?" (Sat).
  2. One save-able post: Thursday's FAQ carousel answers the six things people
     ask before a trial, and asks for the save.
  3. Fewer feature-led posts: only Tuesday's carousel is about a new feature,
     and it opens on a question every contractor has argued about ("Whose bill
     is the JCB on?").
  4. Saturday 10:30 am stays (W49's best slot). Friday 25 Dec has no feed post,
     only stories.
- **Follows the launch plan, week 4 (convert):** "What ₹99 a month replaces"
  (Mon), the FAQ on data in India, Telegram, roles and export (Thu), and a story
  to people whose trials are ending, with a call offer (Wed). There is no
  customer story: `consents.md` has no permission recorded, so none is made up.
  The month-2 review is at the end of this file.
- **New in the app since last week (#200–#203, merged 7 and 12 Dec):**
  equipment in daily logs as a lump sum, charged to a labour contractor's RA
  bill (at cost unless you tick their margin) or to a direct cost head; rate
  cards can be moved to another contractor; a task and direct costs card on the
  client payments page. Tuesday's carousel covers the first three; the payments
  card is too small for a post. (#202 was a fix.)
- **Next Sunday, check:** 3-second hold on Monday's reel against W50's reels,
  saves on Thursday's FAQ, and DMs after Wednesday's trial story. Please add
  link clicks and trials for W50 and W51 to `performance.md`.

Reels are rebuilt with `node marketing/social/cut-reel.mjs marketing/social/weeks/2026-W52/reels.json`.
Carousels with `render-carousel.mjs` on `carousel-equipment.json` and `carousel-faq.json`.

---

## 1. Mon 21 Dec, 7:30 pm · Reel · Offer / Pain → fix · `draft`

**Asset:** `reel-replaces.mp4` (20 s, 9:16, narrated, captions burned in; Project Insights guide 0:02–0:23). Cover: `reel-replaces-cover.jpg` (12 s, cost analytics).
Headline is burned into the top of the video: **"The diary. The 9 pm calls. The Sunday spreadsheet."** (kicker: What ₹99 a month replaces)

**Caption**
```
The diary nobody fills in. The 9 pm calls to three supervisors. The spreadsheet you fix every Sunday.

Sitetru reads your costs, schedule and daily logs and shows what needs attention: budget, spent and variance first, then the same view for labour, procurement, inventory and progress.

₹99 per project a month, about ₹3 a day. Free for 14 days, no card. Link in bio.

#constructionindia #contractor #sitemanagement #siteengineer #constructionbusiness #builders #sitetru
```
**First comment:** `Which one do you still do every week: the diary, the calls or the spreadsheet?`
**Alt text:** A Sitetru screen recording of Project Insights for a demo residence: cost analytics with budget, spent and variance, then the labour view, with spoken narration and captions.

---

## 2. Tue 22 Dec, 7:30 pm · Carousel · Pain → fix (new feature) · `draft`

**Asset:** `carousel-equipment-01.png` … `-07.png` (4:5, 7 slides). Screen: daily logs (demo build).

**Caption**
```
The JCB came for half a day. The breaker for two hours. Whose bill does it go on?

New in Sitetru's daily log:
1. Equipment as a lump sum: type that day's amount.
2. Charge it to the labour contractor who used it. It goes on their RA bill, at cost unless you add their margin.
3. Or charge it to one of your direct cost heads.
4. A rate card under the wrong contractor can be moved to another one.

Send this to whoever makes your RA bills.

#rabill #labourcontractor #constructionindia #civilengineering #contractorlife #constructionequipment #sitetru
```
**First comment:** `On your sites, who pays for hired equipment: you or the contractor?`
**Alt text:** Seven slides on equipment in Sitetru's daily log: a lump sum amount for hire that changes every time, charging it to a labour contractor's RA bill at cost or with their margin, charging it to a direct cost head instead, and moving a rate card to another contractor, ending with the 14-day free trial.

---

## 3. Wed 23 Dec, 7:30 pm · Reel · Site-money know-how · `draft`

**Asset:** `reel-task-costs.mp4` (15 s, 9:16, narrated, captions burned in; Cost Management guide 0:13–0:28). Cover: `reel-task-costs-cover.jpg` (1 s).
Headline is burned into the top of the video: **"Find the task eating your budget before the last bill."**

**Caption**
```
Most contractors find out a site lost money when the last bill comes in.

In Sitetru's Cost Management, Task Costs breaks the spend down by WBS task: material, labour and direct costs, planned against actual, with a status on each. The overview shows cost by category and the latest transactions.

So the task that's going over shows up while the job is still running.

Founding 100: log 5 daily reports in your first 14 days and get 3 months free. Link in bio.

#constructioncost #civilengineering #projectmanagement #contractorlife #constructionindia #quantitysurveyor #sitetru
```
**First comment:** `Which part of the job usually goes over budget on your sites?`
**Alt text:** A Sitetru screen recording of Cost Management for a demo residence: the cost by category chart, then Task Costs with material, labour and direct costs planned against actual for each WBS task, with narration and captions.

---

## 4. Thu 24 Dec, 7:30 pm · Carousel · Offer / FAQ · `draft`

**Asset:** `carousel-faq-01.png` … `-08.png` (4:5, 8 slides). No screens.

**Caption**
```
The six questions contractors ask us before they try Sitetru, with straight answers.

Where the data is kept. Whether the site engineer needs an app. Who sees your rates. What you can export. What it costs. And what Founding 100 is.

Save this for when you're ready to try it. Something we missed? Ask below.

#constructionindia #contractor #sitemanagement #constructionbusiness #civilengineer #builders #sitetru
```
**First comment:** `What's the one thing you'd need to know before moving a site off WhatsApp?`
**Alt text:** Eight slides answering six questions: data is kept on Google Cloud in Mumbai and never sold; site engineers log from Telegram in Tamil or English; engineers don't see costs or margins; progress reports, the direct cost statement and purchase orders export as PDF or CSV; ₹99 per project a month or ₹990 a year with a 14-day free trial; and what Founding 100 is.

---

## 5. Sat 26 Dec, 10:30 am · Reel · Pain → fix · `draft`

**Asset:** `reel-client-link.mp4` (18.5 s, 9:16, narrated, captions burned in; Dashboard guide 0:33–0:52). Cover: `reel-client-link-cover.jpg` (7 s, the Share with client window).
Headline is burned into the top of the video: **"Client wants site photos again? Send one link."**

**Caption**
```
Your client wants site photos. Again. On WhatsApp, at 10 pm.

In Sitetru, press Share with client on the project dashboard and choose what they see: progress and schedule, site photos, daily work updates, a payment summary. They open a link, no sign-in. Your notes, costs, rates, materials and vendor details are never shown.

Free for 14 days, no card. Link in bio.

#constructionindia #contractor #builders #homeconstruction #civilengineering #sitemanagement #sitetru
```
**First comment:** `How often does your client ask for site photos: daily, weekly, or only before a payment?`
**Alt text:** A Sitetru screen recording of the project dashboard's Share with client window: progress and schedule, site photos and daily work updates ticked, payment summary and number of workers optional, with narration and captions.

---

## Optional: founder reel `[you record]` (not in schedule.json)

Not needed to approve the week. Save it as `founder-reel.mp4` and ask the
weekly session to add it to a later week. It does the launch plan's "real
story" job without needing a customer's permission.

**Script** (25–30 s, to camera, vertical, captions on)
1. Hook (0–3 s): "₹99 a month. Here's what it replaced for me."
2. Story (3–18 s): one evening from your own sites: the diary, the calls, the spreadsheet. Keep site, client and contractor names out.
3. Fix (18–25 s): "Now the site engineer sends the day from Telegram, and I read it at 8 pm."
4. Ask (25–30 s): "Fourteen days free, no card. Link in bio."

[founder: Tamil line]

---

## Stories (daily, 2 frames)

Ready-made frames: `stories/`, with what to add to each in `stories.md`.

| Day | Story |
|---|---|
| Mon | Share reel 1 · poll: "How do you find out how today went on site? I call / WhatsApp group / I go there" |
| Tue | Share the equipment carousel · poll: "Who pays for the JCB on your sites? We do / The contractor / Depends on the job" |
| Wed | Share reel 3 · trial frame: "Started in early December? Your 14 days end about now." Question sticker, reply to each by DM with a 10-minute call offer |
| Thu | Share the FAQ carousel (save to *FAQ*) · question box: "What would you want to know before you try Sitetru?" |
| Fri | 25 Dec poll: "Is your site working today? Full day / Half day / Closed" · trial link sticker (UTM link above); add today's Founding 100 spots-left only if sitetru.com shows it |
| Sat | Share reel 5 · save to highlight *Start here* |
| Sun | Answer 2–3 replies from Thursday's question box, one per frame |

## Replies (use, then personalise)

- **"Price?"** → "₹99 per project a month (about ₹3 a day), or ₹990 a year.
  Free for 14 days, no card: sitetru.com. Happy to show you in a 10-minute
  call if you like."
- **"My trial is ending."** → "Thanks for trying it. Can I call you for 10
  minutes to see what worked and what didn't? If you keep going, it's ₹99 per
  project a month."
- **"What's Founding 100?"** → "The first 100 workspaces that log 5 daily
  reports in their first 14 days get Sitetru free for 3 months from signup,
  then the normal price. Spots left are on sitetru.com."
- **"Can the contractor pay for the JCB?"** → "Yes. In the daily log, charge
  the equipment to that labour contractor and it goes on their RA bill, at
  cost unless you tick their margin."
- **"Can my client see my costs?"** → "No. The client link shows only what you
  tick: progress, photos, daily updates, a payment summary. Notes, costs,
  rates, materials and vendor details are never shown."
- **"Is my data safe?"** → "Stored on Google Cloud in India (Mumbai). Never
  sold, never used to train AI."

## Month 2: what to decide after this week

The launch plan ends here. To plan January by pillar, next Sunday's session
needs, for W49–W52: link clicks and trials (add them to `performance.md`), and
which DMs asked about price. Until then the plan for month 2 is the pillar mix
in `AGENT.md` (pain → fix 35%, site-money 25%, how-to 20%, founder 15%, offer
5%), with every post opening on a site moment, since that is the one thing the
numbers so far point to.

## After the week

The workflow writes reach, plays, saves and shares into `../../performance.md`
on Sunday. Add profile visits, link clicks and trials by hand.
