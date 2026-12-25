# Gemini alone, the graph alone, and both together

We asked a plain language model the same questions we ask the graph, and publish the result whichever way it fell.

**Short version: on the blind set, the AI alone did better than our graph.** The graph's strength is different: on every clash it finds, it shows the path and the rule behind it. That is why the app uses both: *AI proposes, the graph proves.*

| | Own test set (40) | Blind set v2 (40) | False alarms |
|---|---|---|---|
| Gemini alone (`gemini-3.1-flash-lite`), strict | 27 | **36** | 0 of 10 |
| Gemini alone, lenient | 35 | **36** | 0 of 10 |
| MedClash graph alone | **40** | 26 | 0 of 10 |
| Either one (AI + graph) | 40 | **37** | 0 of 10 |

- **Strict:** right verdict and, on our own set, the right clash type. **Lenient:** right verdict only. The blind set never asks for the type, so both scores are the same there.
- **False alarms** are counted on the clean controls: 4 in our own set and 6 in the blind set. That is a small number, so "0" is weak evidence.
- With both combined, 31 of the 34 blind clashes are caught and 20 of those carry a graph path. The other 11 come from the AI only, and the app labels that kind of finding "not verified in our data".

## Where each one falls short
- **The AI** missed 5 clashes in our own set (4 liver-enzyme or blocked-escape cases and 1 dose-spacing case). It said "no clash" for them.
- **The graph** missed 14 clashes in the blind set. Every one includes a brand that is not in our data.

## Limits of this comparison
- One small model, one run per case, temperature 0. The live app tries `gemini-3.5-flash-lite` first, a newer model than the one measured here. A larger model may well score higher. We tried a stronger one, but the free tier was overloaded and the run did not finish, so it is not reported.
- Our own 40 cases were used while the rules were being built, so 40/40 is not an independent score.
- The blind set was written without looking at our data. The graph scored 20/40 on its first run, then 23, 24 and 26 as general brand and interaction coverage grew ([history](HELDOUT-V2.md)). The AI has been run on it once.
- The AI was given brand names, foods, country and, for household questions, the household list. It was not given ingredients. The prompt was fixed before the run and not tuned afterwards.

## Reproduce
```bash
# needs your own free GEMINI_API_KEY in the environment
python eval/llm_baseline.py --models gemini-3.1-flash-lite
```
Prompt, every answer and every score: [`llm_baseline.json`](llm_baseline.json). Scoring tests that need no network: [`tests/test_llm_baseline.py`](../tests/test_llm_baseline.py).

## The AI in the live app, same 40 blind cases

On 25 December 2026 we sent the same 40 cabinets to the live app's own second opinion (`web/api/second-opinion.ts`), one run per case. 38 answers came from `gemini-3.5-flash-lite` and 2 from the `gemini-3.1-flash-lite` fallback. A case counts as "clash found" when the AI lists at least one concern.

- AI alone: **39 of 40**, with **1 false alarm in 6 clean controls**: v2-23, Amlong 5 with Telma 40, a commonly used combination.
- The graph finds no clash in v2-23, so the app shows that concern as *AI only, not verified*.
- This run uses a newer model and a longer prompt than the table above, so the two are not a like-for-like comparison of models.
- We corrected one input before those cases were sent: the case file's key `grapefruitjuice` is sent as "grapefruit juice", as the app does.

Answers: [`live_second_opinion.json`](live_second_opinion.json). Ask again: `node web/scripts/eval-second-opinion.mjs`. Score: `python eval/blind_check.py`.
