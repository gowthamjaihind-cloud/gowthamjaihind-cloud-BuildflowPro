---
name: round2
description: Runs a specific second review round on work already done, in place of a vague "make it better" or "improve this". Use when the owner says something looks off, wants it better, or asks for another pass.
argument-hint: "[what feels off, or leave blank]"
---

Second round on the latest work. What he said: $ARGUMENTS

1. Open the actual result (screenshot, frame, PDF page, bot reply). Not the code.
2. Give it to `fresh-critic` with who will see it. Don't pass on your own opinion.
3. Write a numbered list of at most 6 changes: his point first, then the critic's real findings. Each names
   the exact spot and how it should look or read afterwards. "Improve the header" is not allowed;
   "header: project name wraps to 2 lines at 390 px, never cut" is.
4. Name what stays as it is.
5. Make the changes and look at each one again. Everything not on the list stays untouched.
6. Show before and after, and what is still weak. Stop. No third round unless he asks.
