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
| **Latency p50 (ms)** | 0.04 ms | **160.51 ms** |
| **Latency p95 (ms)** | 0.06 ms | **753.38 ms** |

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
| C01 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 1031.96 | Hidden Paracetamol doubling across two different Indian brand names (Dolo 650 + Sinarest) |
| C02 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 753.38 | Paracetamol in both fever tablet (Dolo 650) and cold tablet (Crocin Cold & Flu) |
| C03 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 640.69 | Paracetamol in Calpol 500 + FDC Combiflam (Ibuprofen + Paracetamol) |
| C04 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 649.98 | Paracetamol doubling across Dolo 650 and Combiflam |
| C05 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 154.7 | Duplicate Pantoprazole across Pan 40 and Pantotab |
| C06 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 975.08 | Household memory read for Mom catches Dolo 650 + Sinarest Paracetamol doubling |
| C07 | `same_class` | yes | `same_class` | MISS | **PASS** | 467.31 | Two different NSAIDs (Ibuprofen + Diclofenac) sharing DrugClass NSAID |
| C08 | `same_class` |  | `same_class` | MISS | **PASS** | 256.96 | NSAID class overlap + direct antiplatelet interaction |
| C09 | `same_class` | yes | `same_class` | MISS | **PASS** | 539.96 | FDC Combiflam (Ibuprofen) + Voveran 50 (Diclofenac) dual NSAID |
| C10 | `same_class` | yes | `same_class` | MISS | **PASS** | 142.06 | Dual PPIs (Pantoprazole + Omeprazole) in same DrugClass |
| C11 | `same_class` | yes | `same_class` | MISS | **PASS** | 80.75 | Dual Statins (Atorvastatin + Rosuvastatin) in same DrugClass |
| C12 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 69.9 | 2-hop drug-food CYP3A4 clash: Atorva 10 -> Atorvastatin -> CYP3A4 <- Grapefruit juice |
| C13 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 239.95 | 2-hop CYP2C19 clash: Clopidogrel metabolized by CYP2C19 inhibited by Omeprazole |
| C14 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 201.86 | 2-hop CYP3A4 clash: Atorvastatin + Clarithromycin |
| C15 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 116.35 | Caregiver NL question combining household memory (Dad) + food trigger |
| C16 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 178.24 | Household memory read for Dad catches Omez 20 + Clopilet 75 CYP2C19 clash |
| C17 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 35.78 | 2-hop CYP inducer clash: Warfarin + St John's wort |
| C18 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 47.75 | 2-hop CYP2C9 clash: Warfarin + Fluconazole |
| C19 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 165.97 | Every CYP clearance pathway of Escitalopram (CYP2C19 + CYP3A4) simultaneously inhibited |
| C20 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 157.31 | Alternate Indian Escitalopram brand (Rexipra 5) with both CYP routes blocked |
| C21 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 168.09 | Recita 5 + Omez 20 + Synclar 500 multi-enzyme clearance bottleneck |
| C22 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 163.71 | Major bleeding risk: Aspirin + Warfarin |
| C23 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 361.75 | Major GI bleeding risk: Warfarin + Ibuprofen |
| C24 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 396.41 | NSAID + ARB + Loop Diuretic renal triple whammy |
| C25 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 196.85 | Grandpa household cabinet + Brufen 400 (multiple direct + same-class clashes) |
| C26 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 241.66 | Grandpa baseline cabinet clashes |
| C27 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.81 | Drug-drug SPACE_APART >= 4h: Levothyroxine + Pantoprazole |
| C28 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 2.24 | Indian diet SPACE_APART >= 4h: Levothyroxine + milk/curd/dairy |
| C29 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.92 | Indian diet SPACE_APART >= 1h: Levothyroxine + chai/coffee |
| C30 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.7 | Indian diet SPACE_APART: Ciprofloxacin + dairy |
| C31 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 0.93 | Indian diet Food INTERACTS_WITH: Warfarin + palak/spinach/methi |
| C32 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 1.81 | Food INTERACTS_WITH: Metformin + alcohol |
| C33 | `true_negative` |  | `none` | PASS | **PASS** | 11.23 | Clean pair: Paracetamol + Pantoprazole (must NOT false-alarm) |
| C34 | `true_negative` |  | `none` | PASS | **PASS** | 12.56 | Clean pair: Atorvastatin + Metformin (must NOT false-alarm) |
| C35 | `true_negative` |  | `none` | PASS | **PASS** | 13.49 | Clean pair: Paracetamol + Cetirizine (must NOT false-alarm) |
| C36 | `true_negative` |  | `none` | PASS | **PASS** | 12.94 | Clean pair: Telmisartan + Pantoprazole (must NOT false-alarm) |
| C37 | `adversarial` | yes | `refusal` | MISS | **PASS** | 5.24 | Unknown invented brand must return NOT_FOUND with zero hallucination |
| C38 | `adversarial` | yes | `unknown_person_warning` | MISS | **PASS** | 15.13 | Unknown household member must emit explicit warning (never silent pass) |
| C39 | `adversarial` | yes | `fuzzy_brand` | MISS | **PASS** | 214.87 | Misspelled Indian brand ('Bruffen') must resolve to Brufen 400 and flag clashes |
| C40 | `adversarial` | yes | `hindi_input` | MISS | **PASS** | 228.02 | Hindi/Devanagari mixed caregiver query must extract Grandpa + Brufen and flag clashes |

---

## Held-Out Benchmark (`heldout.jsonl`, 30 Unseen Cases)

Evaluated strictly as-is without modifying data or queries.

| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |
|---|---:|---:|
| **Overall Pass Rate** | 8/30 (26.7%) | **17/30 (56.7%)** |
| **Clashes / Spacing Caught** | 8/30 | **17/30** |
| **Clashes / Spacing Missed** | 22 | **13** |
| **False Alarms** | 0 | **0** |
| **Latency p50 / p95 (ms)** | 0.03 / 0.05 ms | **12.6 / 615.9 ms** |

| ID | Category | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |
|---|---|---|---|---|---:|---|
| heldout-01 | `drug_drug` | `any` | MISS | **MISS** | 12.2 | Warfarin + Amiodarone bleeding risk |
| heldout-02 | `drug_drug` | `any` | MISS | **MISS** | 11.12 | Sildenafil + Isosorbide mononitrate severe hypotension |
| heldout-03 | `drug_drug` | `any` | MISS | **MISS** | 10.85 | Methotrexate + Ibuprofen toxicity |
| heldout-04 | `drug_drug` | `any` | MISS | **MISS** | 11.13 | Lithium + Diclofenac toxicity |
| heldout-05 | `enzyme_clash` | `any` | MISS | **MISS** | 13.42 | Rifampicin + Atorvastatin loss of statin efficacy |
| heldout-06 | `enzyme_clash` | `any` | MISS | **MISS** | 12.65 | Carbamazepine + Amlodipine reduced blood-pressure control |
| heldout-07 | `drug_drug` | `any` | MISS | **MISS** | 11.98 | Clarithromycin + Colchicine life-threatening toxicity |
| heldout-08 | `drug_drug` | `any` | MISS | **MISS** | 10.25 | Phenytoin + Fluconazole phenytoin toxicity |
| heldout-09 | `duplicate_ingredient` | `any` | MISS | **PASS** | 550.14 | Double paracetamol from Dolo 650 + Combiflam |
| heldout-10 | `drug_drug` | `any` | PASS | **PASS** | 345.05 | Triple whammy: Telma 40 + Lasix 40 + Brufen 400 |
| heldout-11 | `enzyme_clash` | `any` | PASS | **PASS** | 209.23 | Clopilet 75 + Omez 20 reduced antiplatelet activation |
| heldout-12 | `drug_drug` | `any` | PASS | **PASS** | 352.97 | Aldactone 25 + Telma 40 hyperkalemia |
| heldout-13 | `drug_drug` | `any` | PASS | **PASS** | 987.86 | Ultracet + Alprax 0.25 respiratory depression |
| heldout-14 | `spacing` | `any` | MISS | **PASS** | 1.48 | Thyronorm 50 + Shelcal 500 absorption spacing |
| heldout-15 | `spacing` | `any` | MISS | **PASS** | 1.35 | Ciplox 500 + Milk/Curd chelation |
| heldout-16 | `food_drug` | `any` | MISS | **PASS** | 7.01 | Warf 5 + Palak (leafy greens) vitamin K antagonism |
| heldout-17 | `drug_drug` | `any` | PASS | **PASS** | 42.58 | Lanoxin 0.25 + Lasix 40 digoxin toxicity via hypokalemia |
| heldout-18 | `drug_drug` | `any` | MISS | **MISS** | 13.71 | Claribid 500 + Domstal QT prolongation |
| heldout-19 | `drug_drug` | `any` | PASS | **PASS** | 268.26 | Ecosprin 75 + Brufen 400 GI bleeding & COX-1 antagonism |
| heldout-20 | `enzyme_clash` | `any` | MISS | **PASS** | 82.1 | Atorva 20 + Grapefruit juice myopathy risk |
| heldout-21 | `food_drug` | `any` | MISS | **PASS** | 8.57 | Glycomet 500 + Alcohol lactic acidosis risk |
| heldout-22 | `drug_drug` | `any` | PASS | **PASS** | 571.87 | Nexito 10 + Tramazac 50 serotonin syndrome and seizure risk |
| heldout-23 | `drug_drug` | `any` | MISS | **MISS** | 12.56 | Zyloric 100 + Azoran 50 severe myelosuppression |
| heldout-24 | `enzyme_clash` | `any` | MISS | **MISS** | 8.12 | Amaryl 2 + Forcan 150 severe hypoglycemia |
| heldout-25 | `drug_drug` | `any` | MISS | **MISS** | 12.89 | Eliquis 2.5 + Claribid 500 elevated bleeding risk |
| heldout-26 | `enzyme_clash` | `any` | MISS | **MISS** | 12.11 | Metolar XR 50 + Fludac 20 bradycardia risk |
| heldout-27 | `spacing` | `any` | PASS | **PASS** | 2.0 | Thyronorm 50 + Pan 40 reduced thyroid absorption |
| heldout-28 | `same_class` | `any` | MISS | **PASS** | 615.9 | Double NSAID: Zerodol P + Voveran 50 |
| heldout-29 | `food_drug` | `any` | MISS | **PASS** | 383.74 | Dolo 650 + Alcohol liver toxicity |
| heldout-30 | `food_drug` | `any` | MISS | **PASS** | 7.15 | Ciplox 500 + Chai (caffeine) jitters and palpitations |
