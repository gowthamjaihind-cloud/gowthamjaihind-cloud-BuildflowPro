# Week 50 (7 – 13 Dec 2026): the money problems

Status of each post: `draft` → `approved` → `posted`. Approve the week in
GitHub (Actions → Social posts → Run workflow → approve, week `2026-W50`,
posts `all`); it then posts itself at each time below. Every asset is ready:
nothing to record. `schedule.json` is what gets posted: edit a caption there,
not only here.

Link for every post this week:
`https://sitetru.com/?utm_source=instagram&utm_medium=social&utm_campaign=2026-w50`

## What worked last week, and what changes

- **No numbers yet.** Week 49 is the launch week and its first post goes out
  on Mon 30 Nov; `performance.md` has only the empty W49 row and W49's
  `schedule.json` has no posted links yet. So this week follows the launch
  plan (week 2: the money problems) rather than data.
- **No founder recording needed.** Week 49's post 5 waited on your recording.
  This week all three reels are narrated cuts of the video guides, so the
  whole week can be approved with `all`. An optional founder reel script is at
  the end if you want to record one anyway.
- **Moved from the plan:** the RA-bill topic is a reel (the Labour guide shows
  the statement and "never billed twice" on screen), and "site engineers
  don't see your margins" is a carousel (there's no guide footage of roles).
- **New in the app since last week:** nothing user-visible beyond what week 49
  already announced (week logs, variable lump sums). The RA statement and
  "never bill a day twice" (#181, #183) get their own reel on Saturday.
- **Next Sunday, check:** 3-second hold on the narrated reels vs W49's music
  reels, and saves on the GST carousel (a know-how post should be saved).
  If narrated reels hold better, week 51's guide cuts stay narrated.


Reels are rebuilt with `node marketing/social/cut-reel.mjs marketing/social/weeks/2026-W50/reels.json`: shorter, the screen zoomed in so it reads on a phone, and a pain line on the first frame.

---

## 1. Mon 7 Dec, 7:30 pm · Reel · Pain → fix · `draft`

**Asset:** `reel-bill-check.mp4` (21 s, 9:16, narrated, captions burned in, screen zoomed in; Procurement guide 0:28–0:49). Cover: `reel-bill-check-cover.jpg` (1 s).
Headline is burned into the top of the video: **"The bill says one rate. Your PO said another."**

**Caption**
```
The bill says one rate. Your PO said another. Who catches it?

Record the delivery against its PO. Scan the vendor's GST invoice, a photo or a PDF. Sitetru matches it to the PO and flags a rate that's more than 5% off, more quantity than is still due, or a GSTIN that doesn't match the vendor.

Try it free for 14 days. Link in bio.

#constructionindia #contractorlife #procurement #gstindia #sitemanagement #civilengineering #sitetru
```
**First comment:** `How do you check vendor bills today: by hand, your accountant, or not at all?`
**Alt text:** A Sitetru screen recording of the Procurement page: goods receipts against purchase orders, then the Bills tab where vendor bills are matched to orders, with spoken narration and captions.

---

## 2. Tue 8 Dec, 7:30 pm · Carousel · Site-money know-how · `draft`

**Asset:** `carousel-gst-01.png` … `-08.png` (4:5, 8 slides).

**Caption**
```
CGST + SGST, or IGST? It depends on two digits.

Every GSTIN starts with a state code. Same state as your vendor: CGST + SGST, half the rate each. Different states: IGST, the whole rate.

Save this for the next time a vendor bill looks wrong.

#gst #gstindia #constructionindia #contractor #civilengineer #smallbusinessindia #sitetru
```
**First comment:** `Which state are most of your vendors in: yours or the next one?`
**Alt text:** Eight slides explaining GST on a purchase order: the state code at the start of a GSTIN, CGST plus SGST at half the rate each for the same state, IGST at the full rate across states, a ₹1,00,000 example at 18%, and how Sitetru picks the split.

---

## 3. Wed 9 Dec, 7:30 pm · Reel · How-to · `draft`

**Asset:** `reel-stock-card.mp4` (18 s, 9:16, narrated, captions burned in, zoomed on the stock card; Inventory guide 0:10–0:28). Cover: `reel-stock-card-cover.jpg` (4 s).
Headline is burned into the top of the video: **"Where did the cement go?"**

**Caption**
```
Where did the cement go?

Open any material in Sitetru and you get its stock card: every delivery, who it came from, where it was used, and the balance after each.

Count what's really on site, enter it under Reconciliation, and Sitetru shows the difference from what the system expects.

14-day free trial, no card. Link in bio.

#constructionindia #cement #inventorymanagement #sitemanagement #contractorlife #builders #sitetru
```
**First comment:** `How often do you count stock on site: weekly, monthly, or when something runs out?`
**Alt text:** A Sitetru screen recording of Inventory: the stock list, the stock card for OPC 53 grade cement with deliveries, use and running balance, and the Reconciliation tab, with narration and captions.

---

## 4. Thu 10 Dec, 7:30 pm · Carousel · Pain → fix · `draft`

**Asset:** `carousel-roles-01.png` … `-07.png` (4:5, 7 slides).

**Caption**
```
Your site engineer doesn't need to see your margins.

In Sitetru they log the day's work, labour and materials, and record material as it arrives. Costs, bills, payments, RA bills, estimates and margins stay with you, in the app and on Telegram.

Invite your team without opening your books.

#constructionindia #contractor #sitesupervisor #constructionbusiness #projectmanagement #sitetru
```
**First comment:** `Does your site engineer see your rates today?`
**Alt text:** Seven slides on roles in Sitetru: what a site engineer does (daily logs, recording material, quantities) and what they don't see (costs, bills, payments, RA bills, estimates, margins), locked at the database and on Telegram, with a daily log screen.

---

## 5. Sat 12 Dec, 10:30 am · Reel · Site-money know-how · `draft`

**Asset:** `reel-ra-bills.mp4` (15 s, 9:16, narrated, captions burned in, zoomed on the certified bills; Labour guide 0:58–1:13). Cover: `reel-ra-bills-cover.jpg` (1 s).
Headline is burned into the top of the video: **"Never pay a contractor for the same day twice."**

**Caption**
```
Never pay a labour contractor for the same day twice.

Every certified RA bill in Sitetru lists the daily logs it paid for. Change a billed day later, and the difference is settled on the next bill. A day already paid is never billed again.

Each contractor gets a statement: certified, paid, and every day still waiting, lump sums included.

Free for 14 days, no card. Link in bio.

#rabill #labourcontractor #constructionindia #civilengineering #contractorlife #sitetru
```
**First comment:** `Ever paid for the same day twice? Tell me how it was caught.`
**Alt text:** A Sitetru screen recording of RA billing: a demo labour contractor's statement with certified, paid and yet-to-certify days, and certified bills listing the daily logs they paid for, with narration and captions.

---

## Optional: founder reel `[you record]` (not in schedule.json)

If you have 20 minutes on a site this week. Not needed to approve the week.
Save it as `founder-reel.mp4` and ask the weekly session to add it to next week.

**Script** (25–30 s, to camera, vertical, captions on)
1. Hook (0–3 s): "The most expensive line on a vendor bill is the one nobody checks."
2. Story (3–15 s): your own example of a rate or quantity on a bill that didn't match the order. Keep vendor and site names out.
3. Fix (15–25 s): "Now the bill gets scanned, matched to the PO, and anything off gets flagged before I pay."
4. Ask (25–30 s): "Try it free for two weeks. Link in bio."

[founder: Tamil line]

---

## Stories (daily, 2 frames)

Ready-made frames: `stories/`, with what to add to each in `stories.md`.

| Day | Story |
|---|---|
| Mon | Share reel 1 · poll: "Who checks vendor bills against the PO today? Me / My accountant / Nobody really" |
| Tue | Quiz: "You're in Tamil Nadu, your steel vendor is in Karnataka. Which tax?" CGST + SGST / **IGST** · then share the GST carousel |
| Wed | Share reel 3 · question box: "How do you count cement on site today?" |
| Thu | Share the roles carousel · poll: "Can your site engineer see your rates today?" Yes / No |
| Fri | Stock card screen ("Every bag in, every bag used.") · link sticker to the trial (UTM link above) |
| Sat | Share reel 5 · save to highlight *Labour* |
| Sun | Answer 2–3 replies from Wednesday's question box, one per frame |

Save Tuesday's GST frame to *Bills & POs* and Friday's link frame to *Pricing*.

## Replies (use, then personalise)

- **"Price?"** → "₹99 per project a month (about ₹3 a day), or ₹990 a year.
  Free for 14 days, no card: sitetru.com. Happy to show you in a 10-minute
  call if you like."
- **"Does it read any bill?"** → "It reads a photo or PDF of a GST invoice and
  matches it to your purchase order. You check what it read before it's saved."
- **"Can my engineer still post bills / receipts?"** → "Yes. Site engineers log
  work and record material as it arrives. They see quantities, not prices,
  costs or margins."
- **"IGST or CGST + SGST, which is cheaper?"** → "Neither: the total tax is the
  same. Only how it's split on the bill changes, by whether your vendor is in
  your state."
- **"Is my data safe?"** → "Stored on Google Cloud in India (Mumbai). Never
  sold, never used to train AI."

## After the week

The workflow writes reach, plays, saves and shares into `../../performance.md`
on Sunday. Add profile visits, link clicks and trials by hand. The weekly
session uses them to plan week 51.
