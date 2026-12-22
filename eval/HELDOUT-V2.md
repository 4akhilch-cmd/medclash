# Held-out v2 (blind) evaluation set

`eval/heldout_v2.jsonl`: 40 cases (25 India, 15 US), ids `v2-01`..`v2-40`.

## How it was written
Authored blind: the author did not open or read anything under `data/` or `queries/`, so it was not known what the database covers. Only `eval/heldout.jsonl` (for the JSON line format and to avoid duplicating its 30 pairs) and `eval/us_cases.jsonl` (US format) were read. This set was written after held-out v1 had been used to fix data gaps, so v1 is no longer a clean test; v2 is.

## Counts by category (India / US)
- duplicate_ingredient: 5 / 3
- same_class: 2 / 2
- drug_drug: 4 / 2
- enzyme_clash: 4 / 2
- spacing: 2 / 2
- food_drug: 4 / 2
- negative_control (expected_clash "", severity "none"): 4 / 2

## Rules
Scores on this set must be reported as-is. Do not tune the database or matcher against these cases and then re-report the score as held-out; any fixes made after scoring turn this into a development set, and a new blind set is needed.

## First run (blind, before any coverage work), 2026-12-09

| Pack | MedClash on Relate | Flat pairwise table | False alarms (negative controls) |
|---|---|---|---|
| India (25 cases) | **12/25** | 0/25 | 0 |
| US (15 cases) | **8/15** | 0/15 | 0 |
| **Total** | **20/40 (50%)** | 0/40 | **0/6** |
| 2026-12-09, after coverage round M1 (+188 India brands, +220 US brands, 21 ingredients): India 13/25, US 10/15 | **Total 23/40 (57.5%)** | 12/40 (India 7/25, US 5/15; flat pairwise table now resolves more brands) | **0/6** |
| 2026-12-11, after the data audit (28 anticoagulant bleeding interactions from FDA labels, not chosen from this file) and strict brand-name matching: India 13/25, US 11/15 | **Total 24/40 (60%)** | 13/40 (India 7/25, US 6/15) | **0/6** |
| 2026-12-11, frozen set re-run UNCHANGED after the Relate fulltext+vector name resolver, spoken-number/abbreviation/Devanagari/Telugu normalisation and "Did you mean" (India 13/25, US 11/15). No cases, data or matcher thresholds changed. | **Total 24/40 (60%)**, same as the previous row | not re-measured (unchanged code path) | **0/6** |
| 2026-12-22, after 49 more interaction links read from FDA labels for the ingredients with the most brands and no links yet (added under an instruction not to open this file): two more drug-drug cases found, v2-08 and v2-09 | **Total 26/40 (65%)** | not re-measured | **0/6** |

Why the score did not move: `eval/benchmark.py` passes exact brand names, so it never exercises typo or spoken-name resolution. The resolver is scored on its own set, `eval/fuzzy_cases.jsonl` (see `eval/RESULTS.md`); it does not improve this row.

Per-case failures of the 2026-12-11 re-run (16): India v2-01, 03, 04, 05, 08, 09, 12, 15, 17, 18, 20, 21; US v2-27, 28, 35, 36. All are rule or coverage misses (brand or interaction absent from the graph), none is a name-resolution failure.

All 14 misses in the 2026-12-22 run include a brand that is not in our data: v2-01, 03, 04, 05, 12, 15, 17, 18, 20, 21, 27, 28, 35, 36.

Reproduce: split by `country`, then `python eval/benchmark.py --heldout <in-cases> --out /tmp/in.md` and `python eval/benchmark.py --heldout <us-cases> --db data/medclash-us.rl --out /tmp/us.md`.

Most misses resolve in about 10 ms because the brand itself is not in the graph yet (e.g. Zerodol SP, Augmentin 625, Telma-H, ZzzQuil, Mucinex D): coverage gaps, not rule failures. This file will not be used to pick which brands to add; coverage grows from general top-selling brand lists, and this score is reported as-is.
