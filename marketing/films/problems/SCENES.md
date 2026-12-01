# "Three problems": real site problems, real app use

A 30 s, 9:16 film for Instagram and WhatsApp Status. Three things that go wrong
on Indian sites every week, each answered by **actual use of the app** filmed
on a phone screen (the demo build, sample data), with motion effects that
follow the real taps. Nothing on screen is invented: every number is the demo
app's own.

## The problems (and only what the app really does about them)

| # | Real problem on site | What Sitetru does (in the app today) | Filmed on screen |
|---|---|---|---|
| 1 | **You find out at night.** The owner calls the supervisor, the foreman and the store at 9 pm and gets three different stories. | The site engineer logs the day (task, progress, labour by trade, materials) from the app or Telegram. The owner sees it live. | Daily tab → today's log: *Brickwork / blockwork · by Suresh · Site Engineer · 65%*, Mason 8, Helper 14 → *Total workforce 22 deployed* |
| 2 | **Cement goes missing.** Bags are delivered, bags are used, and the store count never matches. | Every material has a stock card: each delivery (GRN against the PO) in, each use out, with the balance. Reconciliation takes a physical count and shows the difference from what the system expects. | Inventory → *OPC 53 Grade Cement* stock card: received 596, used 1,860, **in stock 420** → Reconciliation: system 420, physical count typed in |
| 3 | **Paying a labour contractor for the same day twice.** Headcounts on the bill don't match what happened; a day gets billed again. | RA bills are built from the daily logs. The contractor statement lists every day still to certify, with workers and amount, and a day already paid is never billed twice. | Labour & Billing → RA Billing → *Sample Labour Contractor*: **yet to certify ₹1,76,050 · 11 daily logs**, each day listed (e.g. 19 Nov · Mason × 9, Helper × 15, Bar Bender × 2 · ₹20,400) |

## Shot list (120 BPM, every cut on a beat)

| Beats | Shot | On screen |
|---|---|---|
| 2 | Type | **9 PM.** |
| 2 | Type | **Third call to site.** |
| 4 | Type | **Still no idea what happened today.** |
| 2 | Problem card | PROBLEM 1 · **You find out at night.** |
| 10 | Phone: daily log | The site engineer logs it from site. You see it live. |
| 2 | Problem card | PROBLEM 2 · **Cement goes missing.** |
| 12 | Phone: stock card + reconciliation | Every bag in, every bag used. Count it, and the gap shows. |
| 2 | Problem card | PROBLEM 3 · **Paying for the same day twice.** |
| 10 | Phone: RA statement | Every day on the bill comes from a daily log. A paid day is never billed again. |
| 4 | Logo | **Sitetru** · Truth, reported from site. |
| 4 | Offer | FOUNDING 100 · **3 months free** |
| 4 | End | **sitetru.com** · Link in bio |

## Effects (all driven by the recording's own tap positions and timings)
- Phone floating in 3D, slow tilt; navy background with depth blur and grain.
- Camera follows each tap: push in on the tapped element, pull back to reveal.
- Tap ripple and a soft glowing fingertip at each real tap.
- Highlight glow on the key figure (65%, 22, 420, ₹1,76,050) when it appears.
- Whip transitions with motion blur between shots; hits on the problem cards.
- Score: the repo's own `pulse` cue, its kicks/whooshes/impacts placed on the
  film's cuts (no licence).

## Honesty notes
- Recorded in the demo build with sample data; the demo doesn't save, so the
  film shows data already in the demo rather than a fake "Saved".
- The physical count in reconciliation is typed during the take; the film
  shows the screen exactly as the app renders it.
