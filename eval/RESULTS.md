# MedClash 40-Case Offline Ablation Benchmark

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

Reproducible with one command (zero API keys, zero network calls):

```bash
python eval/benchmark.py
```

## Headline Comparison

| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |
|---|---:|---:|
| **Overall Pass Rate** | 9/40 (22.5%) | **40/40 (100.0%)** |
| **Clashes / Spacing Caught** | 5/34 | **34/34** |
| **Clashes / Spacing Missed** | 29 | **0** |
| **False Alarms (on clean pairs)** | 0 | **0** |
| **Trap Cases Passed** | 0/30 | **30/30** |
| **Latency p50 (ms)** | 0.04 ms | **26.45 ms** |
| **Latency p95 (ms)** | 0.06 ms | **269.77 ms** |

**Scores side by side:** main 40/40 (tuned cases) | held-out 30/30 (100.0%, unseen cases, see the Held-Out section below).

## Breakdown by Category

| Category | Cases | Flat Pairwise Table | MedClash on Relate |
|---|---:|---:|---:|
| `duplicate_ingredient` | 6 | 0/6 | **6/6** |
| `same_class` | 5 | 0/5 | **5/5** |
| `enzyme_clash` | 7 | 0/7 | **7/7** |
| `blocked_escape` | 3 | 0/3 | **3/3** |
| `direct_interaction` | 5 | 5/5 | **5/5** |
| `food_spacing` | 6 | 0/6 | **6/6** |
| `true_negative` | 4 | 4/4 | **4/4** |
| `adversarial` | 4 | 0/4 | **4/4** |

## Per-Case Receipts (All 40 Cases)

| ID | Category | Trap | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |
|---|---|:-:|---|---|---|---:|---|
| C01 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 306.29 | Hidden Paracetamol doubling across two different Indian brand names (Dolo 650 + Sinarest) |
| C02 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 182.53 | Paracetamol in both fever tablet (Dolo 650) and cold tablet (Crocin Cold & Flu) |
| C03 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 230.21 | Paracetamol in Calpol 500 + FDC Combiflam (Ibuprofen + Paracetamol) |
| C04 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 234.24 | Paracetamol doubling across Dolo 650 and Combiflam |
| C05 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 87.89 | Duplicate Pantoprazole across Pan 40 and Pantotab |
| C06 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 269.77 | Household memory read for Mom catches Dolo 650 + Sinarest Paracetamol doubling |
| C07 | `same_class` | yes | `same_class` | MISS | **PASS** | 186.18 | Two different NSAIDs (Ibuprofen + Diclofenac) sharing DrugClass NSAID |
| C08 | `same_class` |  | `same_class` | MISS | **PASS** | 117.74 | NSAID class overlap + direct antiplatelet interaction |
| C09 | `same_class` | yes | `same_class` | MISS | **PASS** | 281.61 | FDC Combiflam (Ibuprofen) + Voveran 50 (Diclofenac) dual NSAID |
| C10 | `same_class` | yes | `same_class` | MISS | **PASS** | 135.43 | Dual PPIs (Pantoprazole + Omeprazole) in same DrugClass |
| C11 | `same_class` | yes | `same_class` | MISS | **PASS** | 57.65 | Dual Statins (Atorvastatin + Rosuvastatin) in same DrugClass |
| C12 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 40.98 | 2-hop drug-food CYP3A4 clash: Atorva 10 -> Atorvastatin -> CYP3A4 <- Grapefruit juice |
| C13 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 61.69 | 2-hop CYP2C19 clash: Clopidogrel metabolized by CYP2C19 inhibited by Omeprazole |
| C14 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 98.26 | 2-hop CYP3A4 clash: Atorvastatin + Clarithromycin |
| C15 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 64.76 | Caregiver NL question combining household memory (Dad) + food trigger |
| C16 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 68.05 | Household memory read for Dad catches Omez 20 + Clopilet 75 CYP2C19 clash |
| C17 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 10.79 | 2-hop CYP inducer clash: Warfarin + St John's wort |
| C18 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 16.02 | 2-hop CYP2C9 clash: Warfarin + Fluconazole |
| C19 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 71.43 | Every CYP clearance pathway of Escitalopram (CYP2C19 + CYP3A4) simultaneously inhibited |
| C20 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 88.73 | Alternate Indian Escitalopram brand (Rexipra 5) with both CYP routes blocked |
| C21 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 79.63 | Recita 5 + Omez 20 + Synclar 500 multi-enzyme clearance bottleneck |
| C22 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 21.5 | Major bleeding risk: Aspirin + Warfarin |
| C23 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 17.46 | Major GI bleeding risk: Warfarin + Ibuprofen |
| C24 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 19.47 | NSAID + ARB + Loop Diuretic renal triple whammy |
| C25 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 26.63 | Grandpa household cabinet + Brufen 400 (multiple direct + same-class clashes) |
| C26 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 23.3 | Grandpa baseline cabinet clashes |
| C27 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.94 | Drug-drug SPACE_APART >= 4h: Levothyroxine + Pantoprazole |
| C28 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.57 | Indian diet SPACE_APART >= 4h: Levothyroxine + milk/curd/dairy |
| C29 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.65 | Indian diet SPACE_APART >= 1h: Levothyroxine + chai/coffee |
| C30 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.66 | Indian diet SPACE_APART: Ciprofloxacin + dairy |
| C31 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 0.96 | Indian diet Food INTERACTS_WITH: Warfarin + palak/spinach/methi |
| C32 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 1.02 | Food INTERACTS_WITH: Metformin + alcohol |
| C33 | `true_negative` |  | `none` | PASS | **PASS** | 14.71 | Clean pair: Paracetamol + Pantoprazole (must NOT false-alarm) |
| C34 | `true_negative` |  | `none` | PASS | **PASS** | 14.1 | Clean pair: Atorvastatin + Metformin (must NOT false-alarm) |
| C35 | `true_negative` |  | `none` | PASS | **PASS** | 14.25 | Clean pair: Paracetamol + Cetirizine (must NOT false-alarm) |
| C36 | `true_negative` |  | `none` | PASS | **PASS** | 14.39 | Clean pair: Telmisartan + Pantoprazole (must NOT false-alarm) |
| C37 | `adversarial` | yes | `refusal` | MISS | **PASS** | 6.55 | Unknown invented brand must return NOT_FOUND with zero hallucination |
| C38 | `adversarial` | yes | `unknown_person_warning` | MISS | **PASS** | 15.7 | Unknown household member must emit explicit warning (never silent pass) |
| C39 | `adversarial` | yes | `fuzzy_brand` | MISS | **PASS** | 26.27 | Misspelled Indian brand ('Bruffen') must resolve to Brufen 400 and flag clashes |
| C40 | `adversarial` | yes | `hindi_input` | MISS | **PASS** | 25.61 | Hindi/Devanagari mixed caregiver query must extract Grandpa + Brufen and flag clashes |

---

## Held-Out Benchmark (`heldout.jsonl`, 30 Unseen Cases)

Evaluated strictly as-is without modifying data or queries. Misses are triaged in `eval/HELDOUT-MISSES.md`.

| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |
|---|---:|---:|
| **Overall Pass Rate** | 18/30 (60.0%) | **30/30 (100.0%)** |
| **Clashes / Spacing Caught** | 18/30 | **30/30** |
| **Clashes / Spacing Missed** | 12 | **0** |
| **False Alarms** | 0 | **0** |
| **Latency p50 / p95 (ms)** | 0.03 / 0.04 ms | **23.34 / 275.64 ms** |

| ID | Category | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |
|---|---|---|---|---|---:|---|
| heldout-01 | `drug_drug` | `any` | PASS | **PASS** | 15.7 | Warfarin + Amiodarone bleeding risk |
| heldout-02 | `drug_drug` | `any` | PASS | **PASS** | 21.49 | Sildenafil + Isosorbide mononitrate severe hypotension |
| heldout-03 | `drug_drug` | `any` | PASS | **PASS** | 14.61 | Methotrexate + Ibuprofen toxicity |
| heldout-04 | `drug_drug` | `any` | PASS | **PASS** | 17.03 | Lithium + Diclofenac toxicity |
| heldout-05 | `enzyme_clash` | `any` | MISS | **PASS** | 43.12 | Rifampicin + Atorvastatin loss of statin efficacy |
| heldout-06 | `enzyme_clash` | `any` | MISS | **PASS** | 253.92 | Carbamazepine + Amlodipine reduced blood-pressure control |
| heldout-07 | `drug_drug` | `any` | PASS | **PASS** | 97.73 | Clarithromycin + Colchicine life-threatening toxicity |
| heldout-08 | `drug_drug` | `any` | PASS | **PASS** | 20.14 | Phenytoin + Fluconazole phenytoin toxicity |
| heldout-09 | `duplicate_ingredient` | `any` | MISS | **PASS** | 218.4 | Double paracetamol from Dolo 650 + Combiflam |
| heldout-10 | `drug_drug` | `any` | PASS | **PASS** | 21.39 | Triple whammy: Telma 40 + Lasix 40 + Brufen 400 |
| heldout-11 | `enzyme_clash` | `any` | PASS | **PASS** | 61.73 | Clopilet 75 + Omez 20 reduced antiplatelet activation |
| heldout-12 | `drug_drug` | `any` | PASS | **PASS** | 19.26 | Aldactone 25 + Telma 40 hyperkalemia |
| heldout-13 | `drug_drug` | `any` | PASS | **PASS** | 143.56 | Ultracet + Alprax 0.25 respiratory depression |
| heldout-14 | `spacing` | `any` | MISS | **PASS** | 1.78 | Thyronorm 50 + Shelcal 500 absorption spacing |
| heldout-15 | `spacing` | `any` | MISS | **PASS** | 1.78 | Ciplox 500 + Milk/Curd chelation |
| heldout-16 | `food_drug` | `any` | MISS | **PASS** | 9.7 | Warf 5 + Palak (leafy greens) vitamin K antagonism |
| heldout-17 | `drug_drug` | `any` | PASS | **PASS** | 25.19 | Lanoxin 0.25 + Lasix 40 digoxin toxicity via hypokalemia |
| heldout-18 | `drug_drug` | `any` | PASS | **PASS** | 82.05 | Claribid 500 + Domstal QT prolongation |
| heldout-19 | `drug_drug` | `any` | PASS | **PASS** | 148.62 | Ecosprin 75 + Brufen 400 GI bleeding & COX-1 antagonism |
| heldout-20 | `enzyme_clash` | `any` | MISS | **PASS** | 51.6 | Atorva 20 + Grapefruit juice myopathy risk |
| heldout-21 | `food_drug` | `any` | MISS | **PASS** | 9.18 | Glycomet 500 + Alcohol lactic acidosis risk |
| heldout-22 | `drug_drug` | `any` | PASS | **PASS** | 80.16 | Nexito 10 + Tramazac 50 serotonin syndrome and seizure risk |
| heldout-23 | `drug_drug` | `any` | PASS | **PASS** | 20.54 | Zyloric 100 + Azoran 50 severe myelosuppression |
| heldout-24 | `enzyme_clash` | `any` | MISS | **PASS** | 145.34 | Amaryl 2 + Forcan 150 severe hypoglycemia |
| heldout-25 | `drug_drug` | `any` | PASS | **PASS** | 17.11 | Eliquis 2.5 + Claribid 500 elevated bleeding risk |
| heldout-26 | `enzyme_clash` | `any` | PASS | **PASS** | 282.1 | Metolar XR 50 + Fludac 20 bradycardia risk |
| heldout-27 | `spacing` | `any` | PASS | **PASS** | 1.68 | Thyronorm 50 + Pan 40 reduced thyroid absorption |
| heldout-28 | `same_class` | `any` | MISS | **PASS** | 275.64 | Double NSAID: Zerodol P + Voveran 50 |
| heldout-29 | `food_drug` | `any` | MISS | **PASS** | 56.52 | Dolo 650 + Alcohol liver toxicity |
| heldout-30 | `food_drug` | `any` | MISS | **PASS** | 9.02 | Ciplox 500 + Chai (caffeine) jitters and palpitations |

## Fuzzy-name set (separate from blind held-out v2)

`eval/fuzzy_cases.jsonl` (15 cases: typos, spoken numbers, partial strip text, Devanagari/Telugu phonetic, plus negative controls that must stay "not checked"). Run: `python eval/fuzzy_runner.py`.

Result 2026-12-11: **14/15 (93%)**, 0 wrong matches. Failure: f-13 `Zyrtek 10` (US) is not resolved to Zyrtec 10 and stays "not checked". The matcher was not loosened. This set is written by the same author as the resolver, so it is a development set; it makes no claim about blind v2 (that row only moves with catalogue expansion).
