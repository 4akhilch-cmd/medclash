# Data & Relate Compatibility Log

## Task 1: Environment & Relate 1.6.0 Cypher Feature Check

- Python: 3.13.2 in project `.venv`
- Packages: `relate-db==1.6.0`, `pytest==9.2.0`
- Verified Cypher features on single-file `.rl` store:
  - Scalar parameters (`$k`): **OK**
  - List parameters with `IN $ks` and `UNWIND $ks`: **OK**
  - Variable-length paths (`-[*1..2]-`): **OK**
  - `NOT EXISTS { MATCH ... }` subqueries: **OK**
  - `nodes(p)` and `relationships(p)`: **OK**
  - `CREATE VECTOR INDEX brand_vec ...` (`64`, `cosine`): **OK**
  - `SEARCH b IN (VECTOR INDEX brand_vec FOR vector($v, 64, FLOAT32) LIMIT $lim) SCORE AS s`: **OK** (both literal and parameterized `LIMIT` work)
  - `UNION ALL`: **OK**
  - `ANY(k IN $ks WHERE ...)`: **OK**

## Cross-Front-End Compatibility Decisions

1. **Trigram vectorization (`queries/trigram_examples.json`)**:
   - Uses lowercase + two-space padding on each side (`f"  {text.strip().lower()}  "`), 3-char sliding window, `int(hashlib.md5(tri.encode("utf-8")).hexdigest(), 16) % 64` (equivalent to `md5Bytes[15] & 63`), L2-normalized and rounded to 6 decimal places.
   - Matches `web/src/trigram.ts` exactly so `web/tests/parity.test.ts` passes with zero edits to `web/`.
2. **Food key matching**:
   - `Food` nodes use keys `grapefruitjuice`, `alcohol`, `stjohnswort` (matching `web/src/fixture.cypher` and `web/tests/db.test.ts`).
   - `enzyme_clash.cypher` and `safer_swap.cypher` match `f.key IN $foods OR (f.key = 'grapefruitjuice' AND 'grapefruit' IN $foods)` so both `web/` (`grapefruitjuice`) and `agent/` (`grapefruit`) work seamlessly.
3. **Query return columns & path step format**:
   - All 7 queries in `queries/*.cypher` return the union of columns expected by `web/src/db.ts` and `agent/ask.py` (e.g. `clash_type`, `total_mg`, `modifier_brand`/`perpetrator`, `swap_brand_key`/`swap_key`, `brand`/`brand_name`).
   - Path lists use `{label, name}` and `{rel, dir}` (`dir: 'in'` for reversed arrows), which renders cleanly in both Cytoscape (`web/`) and ASCII path arrows (`agent/` and CLI).
4. **Demo household**:
   - Grandpa (72): Ecosprin 75, Telma 40, Glycomet 500, Brufen 400, Lasix 40 (NSAID same_class + aspirin/ibuprofen & triple-whammy direct_interaction; Paracetamol swaps).
   - Mom (64): Dolo 650, Sinarest, Pan 40 (Paracetamol duplicate_ingredient: 650 + 500 = 1150 mg).
   - Dad (67): Atorva 10, Clopilet 75, Omez 20 (Omeprazole/Clopidogrel CYP2C19 enzyme_clash + direct_interaction; Atorva 10 + Grapefruit juice CYP3A4 food enzyme_clash; Pan 40 / Rosuvas 10 swaps).

## Data Audit, Depth, Queries & Trigram Unification

1. **Task 1 Accuracy Audit (`data/AUDIT.md`)**:
   - Removed unconfirmed `Food:alcohol INHIBITS CYP2C9` (FDA tables & DailyMed warfarin labels do not classify alcohol as a direct CYP2C9 inhibitor).
   - Replaced `paracetamol METABOLIZED_BY CYP1A2` with `paracetamol METABOLIZED_BY CYP2E1 (minor)` (DailyMed acetaminophen labeling: CYP2E1 forms NAPQI; induced by chronic alcohol).
   - Fixed 7 `max_daily_mg` values (`warfarin` blank — individualized by INR; `apixaban` 20; `rivaroxaban` 30; `ramipril` 20; `chlorthalidone` 100; `famotidine` 80; `azithromycin` blank — indication-dependent).
   - Replaced every generic `https://dailymed.nlm.nih.gov/` citation with drug-specific DailyMed search URLs, FDA CYP table URLs, FDA safety communication URLs, or EMA/UK EMC SmPC/CDSCO URLs for non-US drugs.
2. **Task 2 Depth (`data/curated/`)**:
   - Expanded `enzymes.csv` to 48 `METABOLIZED_BY` and 21 `INHIBITS`/`INDUCES` edges (6 CYP enzymes including `CYP2E1`), adding documented food/lifestyle modifiers `alcohol` (CYP2E1 inducer) and `tobaccosmoke` (CYP1A2 inducer).
   - Added 12 missing famous Indian combination/household brands (`D-Cold Total`, `Vicks Action 500 Advanced`, `P-250`, `Meftal-Spas`, `Nimulid`, `Cheston Cold`, `Cetzine`, `Pan-D`, `Rantac 150`, `Telma-H`, `Glycomet-GP 1`, `Ecosprin-AV 75`) and corrected `Saridon` composition to include `Propyphenazone 150 mg` (total: 262 brands, 68 ingredients).
   - Added `doses_per_day` to `household.csv` / `TAKES` edges: Mom takes `Dolo 650` (4x/day = 2600 mg) + `Sinarest` (3x/day = 1500 mg) = **4100 mg/day > 4000 mg/day** FDA max; Grandpa demonstrates the documented NSAID + ARB + loop diuretic **triple whammy** (`Brufen 400` + `Telma 40` + `Lasix 40`) plus `Ecosprin 75`; Dad demonstrates CYP2C19/CYP1A2 + CYP3A4 (with grapefruit) clashes.
3. **Task 5 `safer_swap` Fixes (`queries/safer_swap.cypher`, `data/build.py`)**:
   - Split the single `MATCH` into two `MATCH` clauses to fix the Cypher relationship-isomorphism bug, enabling same-class swaps (`Atorva 10 -> Rosuvas 10`).
   - Separated low-dose cardiac antiplatelet aspirin (`mg <= 150`, e.g. `Ecosprin 75`) from `Fever & Pain` swaps so `Ecosprin 75` is never suggested for `Dolo 650` and `Paracetamol` is never suggested for `Ecosprin 75`.
   - Added `popular` rank property on `:Brand` nodes and sliced `collect(DISTINCT alt)[0..2]` per ingredient so recognizable Indian brands (`Crocin Advance`, `Calpol 500`, `Dolo 650`, `Rosuvas 10`) rank first with ≤2 brands per ingredient.
4. **Task 6 Precision, Range Indexes & Grandpa Household**:
   - Aligned `omeprazole INHIBITS CYP2C19` strength to `weak` per the FDA CYP Table (while keeping the FDA Plavix clopidogrel interaction `major`).
   - Added range indexes on `Person(name)`, `Brand(key)`, and `Ingredient(key)`.
   - Replaced `Brufen 400` with `Voveran 50` (Diclofenac 50 mg) in Grandpa's household cabinet so "Can Grandpa take Brufen?" tests adding a new drug while keeping ≥4 immediate clashes (including the triple whammy).
5. **Task 7 Relate Depth (Constraints, Hybrid Fulltext+Vector Search, Blocked Escape Route)**:
   - Added 4 uniqueness `CONSTRAINT`s in `data/build.py` (`Brand.key`, `Ingredient.key`, `Enzyme.name`, `Person.name`).
   - Added `CREATE FULLTEXT INDEX brand_ft FOR (b:Brand) ON EACH [b.name, b.manufacturer]` and `queries/find_brand_hybrid.cypher` using `CALL { FULLTEXT INDEX brand_ft ... UNION ALL VECTOR INDEX brand_vec ... }` (since Relate 1.6.0 returns `SemanticError: COMBINE search source is not supported`, and `web/src/db.ts` passes only `{vec, limit}` to `find_brand.cypher` — keeping `find_brand.cypher` compatible preserves 100% `web/` test parity without touching `web/`).
   - Added 5th clash rule `queries/blocked_escape.cypher` using `all()` + `EXISTS`/`NOT EXISTS` to detect cabinet medicines whose every `METABOLIZED_BY` CYP enzyme is inhibited.
6. **Coverage Expansion to 800 Verified Indian Brands (`data/curate_brands.py`)**:
   - Preserved all 261 existing hand-audited brands (`data/curated/brands.csv` & `contains.csv`) and scanned all **253,973** rows of the MIT A-Z Medicines Dataset of India (`indian_medicine_data.csv`), adding **539** new brands whose compositions passed strict automatic parsing and dose-sanity validation against our 68 curated ingredients (total: **800 brands**, **1,038 `CONTAINS` edges**, **68/68** ingredients covered, **921 nodes**, **1,245 relationships**).
   - **Automatic composition-check reject log:**
     - `unsupported_form_or_length`: 77,603 (syrups/injections/drops or names < 4 or > 32 chars)
     - `unmapped_or_unparseable_comp1`: 61,959 — e.g. `Avil 25 Tablet [Pheniramine (25mg)]`, `Atarax 25mg Tablet [Hydroxyzine (25mg)]`, `Aciloc 150 Tablet [Ranitidine (150mg)]`
     - `non_top_manufacturer`: 49,753
     - `noisy_punctuation_in_name`: 46,460
     - `discontinued`: 7,905
     - `unmapped_or_unparseable_comp2`: 4,214 — e.g. `AF Kit Tablet [Azithromycin (1000mg) + Ornidazole (750mg)]`, `Amifru 40 Tablet [Furosemide (40mg) + Amiloride (5mg)]`, `Atorlip-F Tablet [Atorvastatin (10mg) + Fenofibrate (145mg)]`
     - `duplicate_or_existing_key`: 253
     - `dose_sanity_failed`: 215 — e.g. `Alvizine 10mg Tablet (exceeds_max_daily_mg(levocetirizine:10.0>5.0))`, `Allelin 10mg Tablet`, `Alvocet 10mg Tablet MD`
   - Re-exported `data/export/medclash.cypher`, `data/export/stats.json`, and rebuilt `data/medclash.rl` deterministically via `python data/build.py`.
