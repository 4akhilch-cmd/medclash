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
| **Latency p50 (ms)** | 0.02 ms | **123.4 ms** |
| **Latency p95 (ms)** | 0.06 ms | **528.73 ms** |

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
| C01 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 648.88 | Hidden Paracetamol doubling across two different Indian brand names (Dolo 650 + Sinarest) |
| C02 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 528.73 | Paracetamol in both fever tablet (Dolo 650) and cold tablet (Crocin Cold & Flu) |
| C03 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 469.21 | Paracetamol in Calpol 500 + FDC Combiflam (Ibuprofen + Paracetamol) |
| C04 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 461.79 | Paracetamol doubling across Dolo 650 and Combiflam |
| C05 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 109.11 | Duplicate Pantoprazole across Pan 40 and Pantotab |
| C06 | `duplicate_ingredient` | yes | `duplicate_ingredient` | MISS | **PASS** | 689.21 | Household memory read for Mom catches Dolo 650 + Sinarest Paracetamol doubling |
| C07 | `same_class` | yes | `same_class` | MISS | **PASS** | 354.38 | Two different NSAIDs (Ibuprofen + Diclofenac) sharing DrugClass NSAID |
| C08 | `same_class` |  | `same_class` | MISS | **PASS** | 193.62 | NSAID class overlap + direct antiplatelet interaction |
| C09 | `same_class` | yes | `same_class` | MISS | **PASS** | 449.37 | FDC Combiflam (Ibuprofen) + Voveran 50 (Diclofenac) dual NSAID |
| C10 | `same_class` | yes | `same_class` | MISS | **PASS** | 100.5 | Dual PPIs (Pantoprazole + Omeprazole) in same DrugClass |
| C11 | `same_class` | yes | `same_class` | MISS | **PASS** | 55.46 | Dual Statins (Atorvastatin + Rosuvastatin) in same DrugClass |
| C12 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 56.36 | 2-hop drug-food CYP3A4 clash: Atorva 10 -> Atorvastatin -> CYP3A4 <- Grapefruit juice |
| C13 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 156.97 | 2-hop CYP2C19 clash: Clopidogrel metabolized by CYP2C19 inhibited by Omeprazole |
| C14 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 167.65 | 2-hop CYP3A4 clash: Atorvastatin + Clarithromycin |
| C15 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 76.58 | Caregiver NL question combining household memory (Dad) + food trigger |
| C16 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 157.19 | Household memory read for Dad catches Omez 20 + Clopilet 75 CYP2C19 clash |
| C17 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 34.01 | 2-hop CYP inducer clash: Warfarin + St John's wort |
| C18 | `enzyme_clash` | yes | `enzyme_clash` | MISS | **PASS** | 37.79 | 2-hop CYP2C9 clash: Warfarin + Fluconazole |
| C19 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 137.69 | Every CYP clearance pathway of Escitalopram (CYP2C19 + CYP3A4) simultaneously inhibited |
| C20 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 143.92 | Alternate Indian Escitalopram brand (Rexipra 5) with both CYP routes blocked |
| C21 | `blocked_escape` | yes | `blocked_escape` | MISS | **PASS** | 139.49 | Recita 5 + Omez 20 + Synclar 500 multi-enzyme clearance bottleneck |
| C22 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 105.08 | Major bleeding risk: Aspirin + Warfarin |
| C23 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 240.37 | Major GI bleeding risk: Warfarin + Ibuprofen |
| C24 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 346.39 | NSAID + ARB + Loop Diuretic renal triple whammy |
| C25 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 201.89 | Grandpa household cabinet + Brufen 400 (multiple direct + same-class clashes) |
| C26 | `direct_interaction` |  | `direct_interaction` | PASS | **PASS** | 237.61 | Grandpa baseline cabinet clashes |
| C27 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 4.4 | Drug-drug SPACE_APART >= 4h: Levothyroxine + Pantoprazole |
| C28 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.87 | Indian diet SPACE_APART >= 4h: Levothyroxine + milk/curd/dairy |
| C29 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.63 | Indian diet SPACE_APART >= 1h: Levothyroxine + chai/coffee |
| C30 | `food_spacing` | yes | `spacing` | MISS | **PASS** | 1.44 | Indian diet SPACE_APART: Ciprofloxacin + dairy |
| C31 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 1.67 | Indian diet Food INTERACTS_WITH: Warfarin + palak/spinach/methi |
| C32 | `food_spacing` | yes | `food_interaction` | MISS | **PASS** | 1.08 | Food INTERACTS_WITH: Metformin + alcohol |
| C33 | `true_negative` |  | `none` | PASS | **PASS** | 11.15 | Clean pair: Paracetamol + Pantoprazole (must NOT false-alarm) |
| C34 | `true_negative` |  | `none` | PASS | **PASS** | 9.7 | Clean pair: Atorvastatin + Metformin (must NOT false-alarm) |
| C35 | `true_negative` |  | `none` | PASS | **PASS** | 9.54 | Clean pair: Paracetamol + Cetirizine (must NOT false-alarm) |
| C36 | `true_negative` |  | `none` | PASS | **PASS** | 10.23 | Clean pair: Telmisartan + Pantoprazole (must NOT false-alarm) |
| C37 | `adversarial` | yes | `refusal` | MISS | **PASS** | 5.07 | Unknown invented brand must return NOT_FOUND with zero hallucination |
| C38 | `adversarial` | yes | `unknown_person_warning` | MISS | **PASS** | 6.09 | Unknown household member must emit explicit warning (never silent pass) |
| C39 | `adversarial` | yes | `fuzzy_brand` | MISS | **PASS** | 209.35 | Misspelled Indian brand ('Bruffen') must resolve to Brufen 400 and flag clashes |
| C40 | `adversarial` | yes | `hindi_input` | MISS | **PASS** | 203.54 | Hindi/Devanagari mixed caregiver query must extract Grandpa + Brufen and flag clashes |
