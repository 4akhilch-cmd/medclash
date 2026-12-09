# TOON vs JSON Context Benchmark (`data/medclash.rl`)

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

Measured live by `python scripts/benchmark_toon.py` against `data/medclash.rl`.
`agent/ask.py --gemini` uses TOON (`--context-format toon`, default) to pack verified graph paths and swaps into the LLM prompt with significantly fewer tokens than JSON.

## 1. Native Relate CLI (`relate query --toon` vs `--json`)

| Query | Compact JSON chars | TOON chars | Char savings | Compact JSON tokens | TOON tokens | Token savings |
|---|---:|---:|---:|---:|---:|---:|
| Household cabinets (all members) | 1,362 | 753 | **44.7%** | 462 | 192 | **58.4%** |
| Top 50 popular Indian brands | 4,816 | 2,508 | **47.9%** | 1,491 | 584 | **60.8%** |
| All CYP enzyme metabolic edges | 7,665 | 5,496 | **28.3%** | 2,386 | 1,474 | **38.2%** |
| Direct drug-drug interactions | 7,138 | 5,245 | **26.5%** | 1,876 | 1,079 | **42.5%** |
| Grandpa clash paths + sources | 865 | 695 | **19.7%** | 252 | 172 | **31.7%** |
| **Total across 5 queries** | **21,846** | **14,697** | **32.7%** | **6,467** | **3,501** | **45.9%** |

## 2. Caregiver Assistant LLM Context (`agent/ask.py --toon` vs JSON)

| Caregiver Question | Pretty JSON tokens | Compact JSON tokens | TOON tokens | Savings vs Pretty JSON | Savings vs Compact JSON |
|---|---:|---:|---:|---:|---:|
| Can Grandpa take Brufen for knee pain? | 1,178 | 1,078 | 676 | **42.6%** | **37.3%** |
| Check Mom's medicines | 1,123 | 966 | 188 | **83.3%** | **80.5%** |
| Can Dad have grapefruit juice with Atorva 10? | 862 | 782 | 459 | **46.8%** | **41.3%** |
| Can I take Omez 20 and Clopilet 75 together? | 920 | 819 | 324 | **64.8%** | **60.4%** |
| **Total across 4 questions** | **4,083** | **3,645** | **1,647** | **59.7%** | **54.8%** |

## 3. Sample TOON Output (`python agent/ask.py --toon "Can Grandpa take Brufen for knee pain?"`)

```text
meta:
  verdict: CLASH_FOUND
  person: Grandpa
  brands_checked: Brufen 400
clashes[9]{clash_type,path,source,effect,total_mg,max_daily_mg}:
  same_class,Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Aspirin <-[CONTAINS]- Ecosprin 75,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=ibuprofen,,,
  same_class,Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Diclofenac <-[CONTAINS]- Voveran 50,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=ibuprofen,,,
  same_class,Ecosprin 75 -[CONTAINS]-> Aspirin -[IN_CLASS]-> NSAID <-[IN_CLASS]- Diclofenac <-[CONTAINS]- Voveran 50,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=aspirin,,,
  direct_interaction,Brufen 400 -[CONTAINS]-> Ibuprofen -[INTERACTS_WITH]-> Aspirin <-[CONTAINS]- Ecosprin 75,https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers/information-healthcare-professionals-concomitant-use-ibuprofen-and-aspirin,Ibuprofen can block aspirin heart-protective antiplatelet effect and increases GI bleeding risk.,,
  direct_interaction,Ecosprin 75 -[CONTAINS]-> Aspirin -[INTERACTS_WITH]-> Diclofenac <-[CONTAINS]- Voveran 50,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=diclofenac,Combining aspirin with diclofenac increases gastrointestinal bleeding and ulceration risk.,,
  direct_interaction,Brufen 400 -[CONTAINS]-> Ibuprofen -[INTERACTS_WITH]-> Furosemide <-[CONTAINS]- Lasix 40,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=furosemide,NSAIDs reduce diuretic efficacy and increase risk of acute kidney injury (part of triple whammy).,,
  direct_interaction,Brufen 400 -[CONTAINS]-> Ibuprofen -[INTERACTS_WITH]-> Telmisartan <-[CONTAINS]- Telma 40,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=telmisartan,NSAIDs can blunt blood-pressure lowering of ARBs and stress kidney function (especially with diuretics).,,
  direct_interaction,Lasix 40 -[CONTAINS]-> Furosemide -[INTERACTS_WITH]-> Diclofenac <-[CONTAINS]- Voveran 50,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=furosemide,NSAIDs reduce loop diuretic efficacy and raise kidney injury risk.,,
  direct_interaction,Telma 40 -[CONTAINS]-> Telmisartan -[INTERACTS_WITH]-> Diclofenac <-[CONTAINS]- Voveran 50,https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=telmisartan,NSAIDs can blunt ARB blood-pressure control and increase acute kidney injury risk.,,
swaps[2]{instead_of,swap_brand,ingredient,condition}:
  brufen400,Calpol 500,Paracetamol,Fever & Pain
  brufen400,Crocin Advance,Paracetamol,Fever & Pain
```
