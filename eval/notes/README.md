# AI note reading: 24 unseen notes

`notes.json` holds 24 invented US notes (discharge summaries, pharmacy lists, family messages) with the right answers: 51 medicines to take, 24 stopped, 3 with typos, 2 with hidden instructions to the AI, 3 with no medicine at all. An AI assistant (Google Antigravity) wrote them from a brief, without seeing the prompt or the code.

First and only run on the live site, 25 Dec 2026 (`results.json`, made by `node web/scripts/eval-notes.mjs`):

| | Result |
|---|---|
| Medicines to take that were copied | 51 of 51 |
| Daily count right | 51 of 51 |
| Stopped medicines wrongly added | 0 of 24 |
| Medicines added that are not in the answer list | 0 |

This scores the AI's copying, not the match to a product. Matching the same 51 names to our US list, before we added any medicine: 36 matched, 7 asked the person to choose, 8 were not found. We then added missing medicines and typo help, so a later match score is not an unseen one.

Limits: the notes are invented and tidy. Real hospital papers have abbreviations, tables and scanning errors, and will be harder.
