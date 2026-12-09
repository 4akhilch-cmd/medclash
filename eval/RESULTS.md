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
| **Latency p50 (ms)** | 0.07 ms | **331.04 ms** |
| **Latency p95 (ms)** | 0.19 ms | **1484.79 ms** |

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
| C01 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 1553.08 | Hidden Paracetamol doubling across two different Indian brand names (Dolo 650 + Sinarest) |
| C02 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 861.73 | Paracetamol in both fever tablet (Dolo 650) and cold tablet (Crocin Cold & Flu) |
| C03 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 878.48 | Paracetamol in Calpol 500 + FDC Combiflam (Ibuprofen + Paracetamol) |
| C04 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 1059.24 | Paracetamol doubling across Dolo 650 and Combiflam |
| C05 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 327.62 | Duplicate Pantoprazole across Pan 40 and Pantotab |
| C06 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 1484.79 | Household memory read for Mom catches Dolo 650 + Sinarest Paracetamol doubling |
| C07 | `same_class` | yes | `same_class` | MISS | **PASS** | 387.71 | Two different NSAIDs (Ibuprofen + Diclofenac) sharing DrugClass NSAID |
| C08 | `same_class` |  | `same_class` | MISS | **PASS** | 334.47 | NSAID class overlap + direct antiplatelet interaction |
| C09 | `same_class` | yes | `same_class` | MISS | **PASS** | 536.42 | FDC Combiflam (Ibuprofen) + Voveran 50 (Diclofenac) dual NSAID |
| C10 | `same_class` | yes | `same_class` | MISS | **PASS** | 186.25 | Dual PPIs (Pantoprazole + Omeprazole) in same DrugClass |
| C11 | `same_class` | yes | `same_class` | MISS | **PASS** | 67.22 | Dual Statins (Atorvastatin + Rosuvastatin) in same DrugClass |
| C12 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 83.01 | 2-hop drug-food CYP3A4 clash: Atorva 10 -> Atorvastatin -> CYP3A4 <- Grapefruit juice |
| C13 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 125.34 | 2-hop CYP2C19 clash: Clopidogrel metabolized by CYP2C19 inhibited by Omeprazole |
| C14 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 166.02 | 2-hop CYP3A4 clash: Atorvastatin + Clarithromycin |
| C15 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 2030.11 | Caregiver NL question combining household memory (Dad) + food trigger |
| C16 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 514.14 | Household memory read for Dad catches Omez 20 + Clopilet 75 CYP2C19 clash |
| C17 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 389.49 | 2-hop CYP inducer clash: Warfarin + St John's wort |
| C18 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 226.46 | 2-hop CYP2C9 clash: Warfarin + Fluconazole |
| C19 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 416.55 | Every CYP clearance pathway of Escitalopram (CYP2C19 + CYP3A4) simultaneously inhibited |
| C20 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 338.38 | Alternate Indian Escitalopram brand (Rexipra 5) with both CYP routes blocked |
| C21 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 335.2 | Recita 5 + Omez 20 + Synclar 500 multi-enzyme clearance bottleneck |
| C22 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 137.58 | Major bleeding risk: Aspirin + Warfarin |
| C23 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 419.74 | Major GI bleeding risk: Warfarin + Ibuprofen |
| C24 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 502.5 | NSAID + ARB + Loop Diuretic renal triple whammy |
| C25 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 366.97 | Grandpa household cabinet + Brufen 400 (multiple direct + same-class clashes) |
| C26 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 536.11 | Grandpa baseline cabinet clashes |
| C27 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 4.98 | Drug-drug SPACE_APART >= 4h: Levothyroxine + Pantoprazole |
| C28 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 4.54 | Indian diet SPACE_APART >= 4h: Levothyroxine + milk/curd/dairy |
| C29 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 5.18 | Indian diet SPACE_APART >= 1h: Levothyroxine + chai/coffee |
| C30 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 4.18 | Indian diet SPACE_APART: Ciprofloxacin + dairy |
| C31 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 2.19 | Indian diet Food INTERACTS_WITH: Warfarin + palak/spinach/methi |
| C32 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 2.73 | Food INTERACTS_WITH: Metformin + alcohol |
| C33 | `true_negative` |  | `none` | PASS | **PASS** | 30.19 | Clean pair: Paracetamol + Pantoprazole (must NOT false-alarm) |
| C34 | `true_negative` |  | `none` | PASS | **PASS** | 28.11 | Clean pair: Atorvastatin + Metformin (must NOT false-alarm) |
| C35 | `true_negative` |  | `none` | PASS | **PASS** | 24.86 | Clean pair: Paracetamol + Cetirizine (must NOT false-alarm) |
| C36 | `true_negative` |  | `none` | PASS | **PASS** | 28.52 | Clean pair: Telmisartan + Pantoprazole (must NOT false-alarm) |
| C37 | `adversarial` | yes | `refusal` | MISS | **PASS** | 10.67 | Unknown invented brand must return NOT_FOUND with zero hallucination |
| C38 | `adversarial` | yes | `unknown_person_warning` | MISS | **PASS** | 28.66 | Unknown household member must emit explicit warning (never silent pass) |
| C39 | `adversarial` | yes | `fuzzy_brand` | MISS | **PASS** | 400.04 | Misspelled Indian brand ('Bruffen') must resolve to Brufen 400 and flag clashes |
| C40 | `adversarial` | yes | `hindi_input` | MISS | **PASS** | 382.46 | Hindi/Devanagari mixed caregiver query must extract Grandpa + Brufen and flag clashes |

---

## Held-Out Benchmark (`heldout.jsonl`, 30 Unseen Cases)

Evaluated strictly as-is without modifying data or queries. Misses are triaged in `eval/HELDOUT-MISSES.md`.

| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |
|---|---:|---:|
| **Overall Pass Rate** | 18/30 (60.0%) | **30/30 (100.0%)** |
| **Clashes / Spacing Caught** | 18/30 | **30/30** |
| **Clashes / Spacing Missed** | 12 | **0** |
| **False Alarms** | 0 | **0** |
| **Latency p50 / p95 (ms)** | 0.06 / 0.08 ms | **295.89 / 1181.52 ms** |

| ID | Category | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |
|---|---|---|---|---|---:|---|
| heldout-01 | `drug_drug` | `any` | PASS | **PASS** | 94.62 | Warfarin + Amiodarone bleeding risk |
| heldout-02 | `drug_drug` | `any` | PASS | **PASS** | 33.35 | Sildenafil + Isosorbide mononitrate severe hypotension |
| heldout-03 | `drug_drug` | `any` | PASS | **PASS** | 523.65 | Methotrexate + Ibuprofen toxicity |
| heldout-04 | `drug_drug` | `any` | PASS | **PASS** | 457.77 | Lithium + Diclofenac toxicity |
| heldout-05 | `enzyme_clash` | `any` | MISS | **PASS** | 204.67 | Rifampicin + Atorvastatin loss of statin efficacy |
| heldout-06 | `enzyme_clash` | `any` | MISS | **PASS** | 839.37 | Carbamazepine + Amlodipine reduced blood-pressure control |
| heldout-07 | `drug_drug` | `any` | PASS | **PASS** | 319.69 | Clarithromycin + Colchicine life-threatening toxicity |
| heldout-08 | `drug_drug` | `any` | PASS | **PASS** | 27.25 | Phenytoin + Fluconazole phenytoin toxicity |
| heldout-09 | `duplicate_ingredient` | `any` | MISS | **PASS** | 1064.39 | Double paracetamol from Dolo 650 + Combiflam |
| heldout-10 | `drug_drug` | `any` | PASS | **PASS** | 398.38 | Triple whammy: Telma 40 + Lasix 40 + Brufen 400 |
| heldout-11 | `enzyme_clash` | `any` | PASS | **PASS** | 185.55 | Clopilet 75 + Omez 20 reduced antiplatelet activation |
| heldout-12 | `drug_drug` | `any` | PASS | **PASS** | 563.87 | Aldactone 25 + Telma 40 hyperkalemia |
| heldout-13 | `drug_drug` | `any` | PASS | **PASS** | 2199.96 | Ultracet + Alprax 0.25 respiratory depression |
| heldout-14 | `spacing` | `any` | MISS | **PASS** | 3.05 | Thyronorm 50 + Shelcal 500 absorption spacing |
| heldout-15 | `spacing` | `any` | MISS | **PASS** | 4.33 | Ciplox 500 + Milk/Curd chelation |
| heldout-16 | `food_drug` | `any` | MISS | **PASS** | 16.53 | Warf 5 + Palak (leafy greens) vitamin K antagonism |
| heldout-17 | `drug_drug` | `any` | PASS | **PASS** | 57.46 | Lanoxin 0.25 + Lasix 40 digoxin toxicity via hypokalemia |
| heldout-18 | `drug_drug` | `any` | PASS | **PASS** | 379.66 | Claribid 500 + Domstal QT prolongation |
| heldout-19 | `drug_drug` | `any` | PASS | **PASS** | 341.93 | Ecosprin 75 + Brufen 400 GI bleeding & COX-1 antagonism |
| heldout-20 | `enzyme_clash` | `any` | MISS | **PASS** | 119.18 | Atorva 20 + Grapefruit juice myopathy risk |
| heldout-21 | `food_drug` | `any` | MISS | **PASS** | 13.03 | Glycomet 500 + Alcohol lactic acidosis risk |
| heldout-22 | `drug_drug` | `any` | PASS | **PASS** | 1181.52 | Nexito 10 + Tramazac 50 serotonin syndrome and seizure risk |
| heldout-23 | `drug_drug` | `any` | PASS | **PASS** | 25.78 | Zyloric 100 + Azoran 50 severe myelosuppression |
| heldout-24 | `enzyme_clash` | `any` | MISS | **PASS** | 272.08 | Amaryl 2 + Forcan 150 severe hypoglycemia |
| heldout-25 | `drug_drug` | `any` | PASS | **PASS** | 328.62 | Eliquis 2.5 + Claribid 500 elevated bleeding risk |
| heldout-26 | `enzyme_clash` | `any` | PASS | **PASS** | 745.63 | Metolar XR 50 + Fludac 20 bradycardia risk |
| heldout-27 | `spacing` | `any` | PASS | **PASS** | 3.34 | Thyronorm 50 + Pan 40 reduced thyroid absorption |
| heldout-28 | `same_class` | `any` | MISS | **PASS** | 864.55 | Double NSAID: Zerodol P + Voveran 50 |
| heldout-29 | `food_drug` | `any` | MISS | **PASS** | 751.07 | Dolo 650 + Alcohol liver toxicity |
| heldout-30 | `food_drug` | `any` | MISS | **PASS** | 11.02 | Ciplox 500 + Chai (caffeine) jitters and palpitations |
