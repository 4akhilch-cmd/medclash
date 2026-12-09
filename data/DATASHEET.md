# Datasheet for MedClash India Graph (`data/DATASHEET.md`)

> Information only, not medical advice. Check with your doctor or pharmacist.

Structured following Gebru et al., *"Datasheets for Datasets"* (Communications of the ACM, 2021).

---

## 1. Motivation

- **Why was this dataset created?** Indian households routinely purchase medicines by brand name (`Dolo 650`, `Sinarest`, `Combiflam`, `Telma 40`, `Clopilet 75`, `Shelcal 500`) across multiple prescriptions and OTC strips, where the same active ingredient or interacting drug class is hidden behind different trade names. Most open drug-interaction resources index US generic names rather than Indian brand strips, fixed-dose combinations (FDCs), and Indian dietary habits (`palak`, `chai`, `curd/paneer`).
- **Who created it and for what purpose?** Built as an open, zero-server, graph-native reference dataset for **MedClash** (a Relate by Neo4j embedded graph application) so developers, researchers, and civic-health builders can reuse a verified, cited Indian brand → ingredient → CYP enzyme / drug class / food / spacing graph without scraping proprietary databases.

---

## 2. Composition

- **Graph size (`v1.0.0`):** `977` nodes and `1,340` relationships packaged as:
  - `data/release/medclash-india-graph.rl` (Relate 1.6.0 embedded DB, ~1.1 MB)
  - `data/release/medclash-india-graph.cypher` (deterministic Cypher script)
  - `data/release/csv/*.csv` (11 normalized UTF-8 CSV tables)
- **Entity breakdown:**
  - `824` `Brand` nodes (Indian OTC & prescription trade names, including multi-ingredient FDCs, with 64-dim trigram vectors for typo-tolerant search)
  - `80` `Ingredient` nodes (100% coverage of the 60 most-prescribed generics for Indian adults aged 60+ per published Indian geriatric prescription-pattern studies + NLEM 2022)
  - `6` `Enzyme` nodes (`CYP3A4`, `CYP2C19`, `CYP2C9`, `CYP2D6`, `CYP1A2`, `CYP2E1`)
  - `7` `Food` nodes (`grapefruitjuice`, `alcohol`, `stjohnswort`, `tobaccosmoke`, `dairy`, `leafygreens`, `caffeine`)
  - `38` `DrugClass` nodes, `19` `Condition` nodes, `3` synthetic demo `Person` nodes (`Grandpa`, `Mom`, `Dad`)
- **Edge breakdown:** `1,063` `CONTAINS`, `63` `INTERACTS_WITH` (54 drug–drug + 9 food–drug), `56` `METABOLIZED_BY`, `15` `INHIBITS`, `6` `INDUCES`, `77` `IN_CLASS`, `38` `USED_FOR`, `11` `SPACE_APART`, `11` `TAKES`.
- **Evidence provenance:** Every `INTERACTS_WITH`, `METABOLIZED_BY`, `INHIBITS`, `INDUCES`, and `SPACE_APART` edge includes `severity`/`strength`, a controlled `evidence_level` (`FDA Boxed Warning / Contraindicated`, `FDA Safety Communication`, `FDA Drug Label (DailyMed)`, `EMA / MHRA / UK EMC SmPC`, `FDA CYP Table (Regulatory)`), and an HTTP `source` URL.
- **Personal data:** **None.** The 3 `Person` nodes (`Grandpa`, `Mom`, `Dad`) are synthetic demo cabinets; no real patient records or PII exist anywhere in the dataset.

---

## 3. Sources & Licences

| Source | Content Derived | Licence / Terms |
|---|---|---|
| **US FDA / NLM DailyMed** (`dailymed.nlm.nih.gov`) | Active-ingredient interaction warnings, `max_daily_mg` ceilings, `SPACE_APART` absorption rules, boxed warnings | US Federal Government work (public domain) |
| **US FDA Drug Development & Drug Interactions CYP Table** (`fda.gov`) | `METABOLIZED_BY`, `INHIBITS`, `INDUCES` substrate/inhibitor/inducer strengths | US Federal Government work (public domain) |
| **EMA EPAR & UK MHRA / EMC SmPC** (`ema.europa.eu`, `medicines.org.uk`) | Non-US drugs widely prescribed in India (`domperidone`, `aceclofenac`, `nimesulide`, `etoricoxib`, `gliclazide`, `vildagliptin`) | Public regulatory prescribing information (attribution retained via `source` URLs) |
| **MoHFW India NLEM 2022 & Indian Geriatric Prescription Audits** (Shah et al. 2012, Zaveri et al. 2010, Rakesh et al. 2017) | Prioritization of the 60 most-prescribed generics for Indian adults 60+ | Published open academic/government references |
| **Curated Indian Brand–Ingredient Mappings** (`brands.csv`, `contains.csv`) | Trade-name-to-generic strength mappings curated from public Indian pharmacy/packaging references | Released under **CC-BY-4.0** (code in this repo under **MIT**) |

---

## 4. Collection, Build Pipeline & Cleaning

1. **Declarative schema enforcement:** `data/build.py` constructs `data/medclash.rl` deterministically from `data/curated/*.csv`, enforcing `UNIQUE` constraints (`Brand.key`, `Ingredient.key`, `Enzyme.name`, `Person.name`) and a Relate 1.6.0 declarative `CREATE GRAPH TYPE` / `ALTER CURRENT GRAPH TYPE SET` schema requiring `NOT NULL` provenance fields and valid endpoint labels on every build.
2. **Data accuracy audits (`data/AUDIT.md`):**
   - Full audit of initial `enzymes.csv` (30 rows), `interactions.csv` (35 rows), and `ingredients.csv` `max_daily_mg` (64 rows) — fixed 7 `max_daily_mg` ceilings (e.g., blanked individualized warfarin/azithromycin limits), corrected `paracetamol -> CYP2E1`, and removed unconfirmed `alcohol INHIBITS CYP2C9`.
   - Deterministic 30-edge independent second-source cross-check (`seed=20261209`) — 28 confirmed, 1 narrowed (`ofloxacin <-> dairy` → `ofloxacin <-> calciumcarbonate`), 1 false positive removed (`azithromycin <-> dairy`).
3. **Automated quality gates (`tests/`):**
   - Zero missing `severity`, `evidence_level`, or HTTP `source` URLs across all clash/enzyme/spacing edges (`test_medclash.py`).
   - Relate 1.6.0 `db.classify()` read-only gate and Graph Type constraint tests (`test_relate_160_features.py`).
   - Hypothesis property/fuzz tests over randomized cabinets verifying zero crashes, zero forbidden clearance wording, and mandatory disclaimer presence (`test_fuzz.py`).
   - Cross-runtime Python ↔ Relate WASM parity tests (`web/tests/parity.test.ts`).

---

## 5. Known Gaps & Biases

- **Formulation & scope coverage:** Covers `824` high-frequency Indian brands across `80` oral/chronic generics (strong on 60+ geriatric cardiometabolic, analgesic, GI, thyroid, neuropathic, and common antibiotic regimens). Does **not** exhaustively cover oncology agents, biologics, HIV/TB combination regimens (e.g., rifampicin, phenytoin, carbamazepine, lithium, methotrexate, colchicine, amiodarone), injectables, or Ayurvedic/Unani/Siddha/homeopathic preparations.
- **No patient-specific pharmacology:** Does not adjust for age, pediatric dosing, pregnancy/lactation, eGFR/renal impairment, hepatic Child–Pugh class, pharmacogenomics (e.g., CYP2C19 poor metabolizer prevalence in South Asians), or exact dosing frequency beyond optional `TAKES.doses_per_day`.
- **Indian brand variability:** Indian manufacturers occasionally reformulate FDC strengths under similar brand names; users should always verify the printed composition on the physical blister strip.
- **Absence of a clash is not clearance:** An empty query result means no clash was modeled in this graph — it **never** implies a combination is risk-free.

---

## 6. Intended & NOT-Intended Uses

- **Intended uses:**
  - Educational and informational medicine-cabinet awareness tools (helping families prepare questions for their doctor or pharmacist).
  - Open benchmark and starter graph for Relate (Python and WASM) and Neo4j developers building local-first graph/RAG/OCR applications.
  - Academic evaluation of graph-based drug-interaction traversal and Indian brand-name entity resolution.
- **NOT-intended uses:**
  - **NOT medical advice** and **NOT a Clinical Decision Support System (CDSS)**.
  - **NOT** for diagnosing conditions, prescribing, deprescribing, or changing any medication without a qualified doctor or pharmacist.
  - **NOT** for emergency/overdose triage or pediatric/pregnancy dosing.

---

## 7. Maintenance

- **Rebuild & re-package:** Run `python data/build.py && python data/package_release.py` to regenerate `data/release/` deterministically with updated SHA-256 checksums in `data/release/manifest.json`.
- **Versioning & corrections:** All source tables are plain UTF-8 CSVs under `data/curated/` tracked in Git; clinical corrections should cite a public regulatory label (DailyMed, FDA, EMA, UK EMC, or CDSCO) and pass `pytest tests/`.
