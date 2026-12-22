---
name: job
description: Turns a rough one-line ask into a complete job with a clear finish line, then does it end to end. Use for any feature, or any bug that could have related cases. Not for a one-line text or colour change.
argument-hint: "[what you want, in your own words]"
---

The ask: $ARGUMENTS

1. **Look first.** Read the relevant code. Check `git log --oneline -15 -- <files>`: if this area was fixed
   recently, find out why that fix was not enough.
2. **Write the brief in the chat, 8 lines at most:**
   - Outcome: what the user can do afterwards that they can't now
   - Cases: every sibling case you found, marked in or out
   - Done when: 3 to 5 checks with a real input and the expected result
   - Untouched: what must stay exactly as it is
   - Rough time
3. **Go straight on.** Stop for an answer only if the job touches live billing, deletes or migrates data,
   widens who can see something, or has two readings that lead to different products. If a picture he has decides
   the layout or the numbers, ask and wait. If it would only help, ask, carry on, and say what you assumed.
4. **Do all the cases in one branch.** Short update only when a major part starts or the plan changes.
5. **Check** each "Done when" line once, at the level CLAUDE.md sets.
6. **If people will see it,** run the `fresh-critic` step from CLAUDE.md.
7. **Finish with:** the answer in one line; each "Done when" line as passed, failed or not checked; how he
   can check it on his phone in under a minute; what is still weak; other things noticed but not done.
