# Week 1 (4 – 10 Jan 2027): month 2, the week before Pongal

> **Reviewed 2 Jan: 3 posts scheduled** (Tue 5 Jan 9 pm carousel, Wed 6 half-spent reel,
> Thu 7 Pongal checklist). Claims checked against the app, reels inside the safe area,
> publisher check passes. The statement reel and the where-used reel stay in the folder,
> unscheduled. Auto-press is set for Tue, Wed and Thu at 7:31 pm IST.

Status of each post: `draft` → `approved` → `posted`. Approve the week in
GitHub (Actions → Social posts → Run workflow → approve, week `2027-W01`,
posts `all`, or the numbers you want); it then posts itself at each time below.
Every asset is ready: nothing to record. `schedule.json` is what gets posted:
edit a caption there, not only here.

> **Keeping the 3-a-week pace you set for week 51?** Approve posts `2,3,4`:
> the 9 pm call, half the money spent, and the Pongal checklist. Post 4 is tied
> to the date: after Pongal it is no use.

Link for every post this week:
`https://sitetru.com/?utm_source=instagram&utm_medium=social&utm_campaign=2027-w01`

## What worked last week, and what changes

- **Nothing has posted since Sat 12 Dec.** Week 51's three posts are still
  `draft` on main. Weeks 52 and 53 are only on their `social/` branches. Week
  53 starts Mon 28 Dec, 7:30 pm, and needs approving before then.
- **Numbers (from `performance.md`):** W49 reached 440 (738 plays, 3 shares),
  best post **w49-5-story** ("9 PM. Third call to site"). W50 reached 56 (103
  plays), best post **w50-1-bill-check**. W51 is zero because nothing went out.
  There is no W52 row. Saves are 0 throughout; link clicks and trials are blank,
  so we can't say which post brings trials. Two posted weeks is too little to
  prove a pattern.
- **What changes because of it:**
  1. The best post was the 9 pm call, so Tuesday goes back to that moment.
  2. Hooks are a situation or an argument on site, not a feature name.
  3. One post for the calendar: labour accounts before Pongal (Thursday), made
     to be saved and forwarded.
  4. The reel's small heading now says Sitetru, so people who don't open the
     caption know whose app it is.
- **Pillars:** pain → fix 2, site-money 2, how-to 1. No founder post: week 53
  has one. Founding 100 is left out of the posts because sitetru.com could not
  be opened from this session to check the offer is still showing.
- **New in the app since last week:** nothing users can see. The one merged PR
  (#205) was setup and deploy work.
- **Posted links:** Week 53 (last Sunday's draft) has none, as it isn't approved. W50's five are in
  its `schedule.json`; Instagram could not be opened from here, so they were
  **not checked**.

Reels are rebuilt with `node marketing/social/cut-reel.mjs marketing/social/weeks/2027-W01/reels.json`.
Carousels with `render-carousel.mjs` on `carousel-9pm.json` and `carousel-pongal.json`.

---

## 1. Mon 4 Jan, 7:30 pm · Reel · Site-money know-how · `draft`

**Asset:** `reel-statement.mp4` (12 s, 9:16, narrated, captions burned in; Labour guide 0:46–0:58). Cover: `reel-statement-cover.jpg` (4 s, the statement).
Headline on the video: **"He says 12 days. Your notebook says 10."**

**Caption**
```
Payment day. The contractor says 12 days. Your notebook says 10. Now it's an argument.

In Sitetru, click the contractor's name and you get their statement: what's certified, what's paid, what's owed now, and every day still waiting to be certified, with the task, the workers and the amount.

Go through it together, line by line.

Free for 14 days, no card. Link in bio.

#labourcontractor #rabill #constructionindia #contractorlife #civilengineering #sitemanagement #sitetru
```
**First comment:** `How do you settle it when your count and the contractor's don't match?`
**Alt text:** A Sitetru screen recording for a demo project: clicking Sample Labour Contractor opens their RA statement with certified, paid, owed now and yet to certify, then a day-by-day list with task, workers and amount, with narration and captions.

---

## 2. Tue 5 Jan, 7:30 pm · Carousel · Pain → fix · `draft`

**Asset:** `carousel-9pm-01.png` … `-07.png` (4:5, 7 slides). No screens.
First slide: **"5 questions you ask every night."**

**Caption**
```
9 pm. You call the site. It's the same five questions every night.

How many came? How much got done? Did the steel come? How much cement is left? Where are the photos?

If the day was logged, every answer is already in Sitetru. Your site engineer can send it from Telegram: a message, a photo or a voice note.

Send this to the person you call every night.

#constructionindia #siteengineer #sitemanagement #contractorlife #builders #civilengineering #sitetru
```
**First comment:** `Which question did we miss?`
**Alt text:** Seven slides on the 9 pm call to site: how many came, how much got done, did the steel come, how much cement is left, send me the photos, and where Sitetru holds each answer, ending with the 14-day free trial.

---

## 3. Wed 6 Jan, 7:30 pm · Reel · Pain → fix · `draft`

**Asset:** `reel-half-spent.mp4` (18 s, 9:16, narrated, captions burned in; Dashboard guide 0:03–0:21). Cover: `reel-half-spent-cover.jpg` (6 s, 43% complete beside 50% of budget).
Headline on the video: **"Half the money is spent. Is half the work done?"**

**Caption**
```
Half the money is spent. Is half the work done?

If you only look at the bank balance, you find out too late. Sitetru's project dashboard puts the two side by side: how much of the work is complete, and how much of the budget is used.

In this demo project it's 43% done with 50% of the budget gone. That's a question to ask this week, not at handover.

Free for 14 days, no card. Then ₹99 per project a month. Link in bio.

#constructionbusiness #contractor #constructioncost #constructionindia #civilengineer #builders #sitetru
```
**First comment:** `On your current job, which is ahead: the work or the spending?`
**Alt text:** A Sitetru screen recording of a demo project's dashboard: completion 43 percent beside budget consumed 50 percent, then the phase timeline and schedule, with narration and captions.

---

## 4. Thu 7 Jan, 7:30 pm · Carousel · Site-money know-how · `draft`

**Asset:** `carousel-pongal-01.png` … `-07.png` (4:5, 7 slides). No screens.
First slide: **"Settle your labour contractors before the site empties."**

**Caption**
```
Before Pongal, your crews go home. Settle the accounts before they do, not after.

1. Agree the last working day you're paying for.
2. Fill in the days nobody wrote down.
3. Go through the list day by day, with the contractor.
4. Take off what's already paid.
5. Ask who's coming back, and when.

Save this, and send it to whoever pays your labour contractors.

#pongal #labourcontractor #constructionindia #contractorlife #tamilnadu #sitemanagement #sitetru
```
**First comment:** `How many days does your site stop for Pongal?`
**Alt text:** Seven slides, five checks before Pongal: agree the last working day, fill the missing days, go through the list day by day, take off what's already paid, and ask who is back and when, ending with the 14-day free trial.

---

## 5. Sat 9 Jan, 10:30 am · Reel · How-to · `draft`

**Asset:** `reel-where-used.mp4` (16 s, 9:16, narrated, captions burned in; Consumption guide 0:11–0:27). Cover: `reel-where-used-cover.jpg` (3 s, material beside task).
Headline on the video: **"The blocks are finished. Which floor used them?"**

**Caption**
```
The blocks are finished. The first floor isn't. Where did they go?

When material goes into the daily log, Sitetru keeps the list: which material, on which day, against which task, and how much. Filter it by material, task or date, and take it out as CSV or PDF.

Next time someone asks for another load, check what the last one built.

Free for 14 days, no card. Link in bio.

#constructionindia #materialmanagement #contractorlife #siteengineer #civilengineering #builders #sitetru
```
**First comment:** `Which material disappears fastest on your sites?`
**Alt text:** A Sitetru screen recording of Consumption History for a demo project: AAC blocks, cement and TMT bars, each beside the task that used it, with the search filters, narration and captions.

---

## Optional: founder reel `[founder records]` (not in schedule.json)

**Script** (25–30 s, to camera, vertical)
1. Hook: "The week before Pongal is the hardest week to pay labour."
2. One true story from your own sites. No names of people, sites or contractors.
3. "Now I open the statement and we read it together."
4. "Fourteen days free, no card. Link in bio."

[founder: Tamil line]

---

## Stories (daily)

Ready-made frames in `stories/`; what to add to each is in `stories.md`.

## Replies (use, then personalise)

- **"Price?"** → "₹99 per project a month (about ₹3 a day), or ₹990 a year.
  Free for 14 days, no card: sitetru.com. Happy to show you in a 10-minute
  call if you like."
- **"Can my contractor see the statement?"** → "You open it and go through it
  together. RA billing also exports as CSV or PDF."
- **"Does my site engineer need the app?"** → "No. They can send the day's work
  to the Sitetru bot on Telegram, in Tamil or English."
- **"Will my engineer see the money?"** → "No. Site engineers don't see costs,
  prices or margins."
- **"Is my data safe?"** → "Stored on Google Cloud in India (Mumbai). Never
  sold, never used to train AI."

## After the week

The workflow writes reach, plays, saves and shares into `../../performance.md`
on Sunday. Add profile visits, link clicks and trials by hand.
