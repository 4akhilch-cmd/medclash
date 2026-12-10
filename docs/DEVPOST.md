# MedClash — Devpost Submission

## Tagline
Spot hidden Indian medicine clashes as Relate graph paths

*(57 characters)*

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

---

## Inspiration

Buy **Dolo 650** (650 mg) for fever and **Sinarest** (500 mg) for a cold at two Indian pharmacies and nothing on the strip names warns you both contain **Paracetamol**. Taken at labeled frequency (4× and 3× daily), they reach **4,100 mg/day** — above the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information). In MedClash's own curated dataset ([`data/medclash.rl`](../data/medclash.rl)), **77 of 1,026 Indian brands** contain Paracetamol under different names.

Across India, this overlap is structural: a national meta-analysis of adults aged 60+ found [49% polypharmacy, 31% hyperpolypharmacy, and 28% potentially inappropriate medication use](https://pmc.ncbi.nlm.nih.gov/articles/PMC8173298/) (35% over age 70). Meanwhile, [53.57% self-medicate](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579319/) alongside brand-written prescriptions from multiple doctors, while CDSCO has repeatedly banned irrational fixed-dose combinations — [344 in 2016, 328 in 2018, and 156 more in August 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11970505/).

Flat pairwise tables miss brand aliases, multi-ingredient FDCs, and liver-enzyme pathways. A property graph (`Brand → Ingredient → Enzyme / DrugClass / Food`) matches the real pharmacology — turning hidden clashes into verifiable paths.

---

## What It Does

MedClash turns a family's medicine box into an offline-first property graph powered by **Relate by Neo4j**. One single-file store (`data/medclash.rl`) and **12 shared parameterised Cypher queries** power three zero-key surfaces:

1. **Zero-backend browser app (`@relate/relate-wasm` + OPFS):**
   - Search **1,026 verified Indian brands** with typo tolerance (`Bruffen`, `Doloo`) or **scan medicine strips offline** with Tesseract.js OCR.
   - Trace **6 multi-hop clash & spacing rules** as interactive Cytoscape.js paths: duplicate ingredient (with daily mg sum), same drug class, CYP450 enzyme clashes (drugs + foods), direct drug & Indian diet interactions (`grapefruit`, `alcohol`, `dairy`, `leafygreens`, `caffeine`), `blocked_escape` (every CYP clearance route inhibited), and `SPACE_APART` dose spacing + daily pill timetable.
   - Click **Show Cypher** + **Under the hood** for exact queries and millisecond timings, click **Apply swap** on `NOT EXISTS`-verified alternatives with no clash found in our data, toggle **English / हिन्दी / తెలుగు**, and export a **Doctor Visit Sheet** (Print/PDF or WhatsApp text).
2. **Grounded Caregiver Assistant (`agent/ask.py`) + Relate MCP (`agent/mcp/`):**
   - Runs offline by default (optional free-tier `--gemini` phrasing using compact **TOON** context, saving **45.9%–59.7%** tokens vs JSON). Calls only named Cypher queries, refuses to hallucinate on unknown brands, prints exact Relate queries + ms timings via `--explain`, emits `--toon` tables, and persists household updates (`"Mom started Crocin Cold & Flu"`) as ACID `(:Person)-[:TAKES]->(:Brand)` edges (verified under concurrent caregivers in `scripts/family_sync.py`).
3. **Python CLI + Bidirectional Neo4j Bridge (`scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py`):**
   - Inspect cabinets (`python -m medclash household`), check Indian diet dose spacing (`medclash spacing`), generate a daily pill schedule (`medclash timetable`), query in compact `--toon` format, install Relate's agent skill (`relate skill install`), serve over HTTP/Bolt/MCP (`relate serve`), or push/pull the exact graph (all **1,233 nodes** and **1,833 relationships**) with Neo4j Aura Free or local Neo4j (`docs/NEO4J.md`).

---

## How Relate Is Used (Feature → File)

| Relate Capability | Exact File(s) in Repo |
|---|---|
| **Single-file `.rl` store** (1,233 nodes, 1,833 relationships: 1,026 Brands, 113 Ingredients, 6 CYP Enzymes, 7 Foods, 55 DrugClasses, 23 Conditions, 3 Persons) | `data/medclash.rl`, `data/build.py`, `data/export/stats.json` |
| **12 shared Cypher 25 queries** (5 clash rules + `food_interaction`, `spacing`, `timetable`, `safer_swap`, `find_brand`, `find_brand_hybrid`, `household_cabinet`) | `queries/*.cypher` (all 12 files) |
| **`NOT EXISTS` zero-clash swap proof** | `queries/safer_swap.cypher` |
| **`SPACE_APART` dose spacing & daily timetable** (13 edges across drugs & Indian diet items) | `queries/spacing.cypher`, `queries/timetable.cypher`, `data/medclash/timetable.py` |
| **Hybrid `FULLTEXT` (`brand_ft`) + `VECTOR` (`brand_vec`, 64-dim cosine) search** | `queries/find_brand_hybrid.cypher`, `queries/find_brand.cypher`, `data/medclash/trigram.py`, `web/src/trigram.ts` |
| **4 `UNIQUE` constraints (plus 65 `CREATE GRAPH TYPE` schema constraints) + concurrent ACID WAL transactions** | `data/build.py`, `agent/tools.py`, `scripts/family_sync.py`, `web/src/db.ts` |
| **In-browser `@relate/relate-wasm` + OPFS Web Worker + engine telemetry** | `web/src/db.ts`, `web/src/opfsSync.ts`, `web/src/relateOpfs.worker.ts` |
| **Built-in Relate MCP server (`--mcp stdio --read-only --safe`) + live transcript** | `agent/mcp/*.json`, `agent/mcp_smoke.py`, `agent/mcp/TRANSCRIPT.md` |
| **TOON compact LLM output (`--toon`) + `relate skill install`** | `agent/toon.py`, `agent/TOON_BENCHMARK.md`, `agent/SKILL_DISCOVERY.md` |
| **"Show your working" query timings (`--explain`)** | `agent/ask.py`, `agent/tools.py` |
| **Bidirectional Neo4j Bolt bridge (push all 1,233 nodes & 1,833 rels + subgraph pull)** | `scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py`, `docs/NEO4J.md`, `docs/RELATE.md` |

---

## Challenges We Ran Into

- **Cypher relationship isomorphism blocking same-class swaps:** A single `MATCH` over `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` silently blocked valid same-class swaps (`Atorva 10 → Rosuvas 10`). Splitting into two `MATCH` clauses unlocked same-class swaps across CLI, agent, and browser.
- **Clinical guardrails on Indian combinations:** Low-dose cardiac aspirin (`Ecosprin 75`) is chemically an NSAID; separating `Antiplatelet` / `Heart Protection` prevented suggesting paracetamol for cardiac protection or `Ecosprin 75` for fever.
- **Data hygiene at 1,026-brand scale:** Scanning 253,973 rows from the MIT Indian Medicine Dataset required strict automatic composition parsing + `max_daily_mg` dose-sanity validation (`data/curate_brands.py`), rejecting 215 dose-typo rows and 66,000+ unmapped/partial rows (`data/DECISIONS.md`, `data/AUDIT.md`).
- **Python / TypeScript vector parity:** Matching 64-dim MD5 char-trigram embeddings bit-for-bit (`queries/trigram_examples.json`) and verifying 10-cabinet WASM-vs-`.rl` parity.

### Proof in Numbers
- **40/40 vs 9/40:** MedClash on Relate passes all 40 ablation cases (30/30 traps) vs 9/40 for a flat pairwise table (`eval/RESULTS.md`). On 30 unseen held-out cases it scores 17/30 (56.7%) vs 8/30 flat; every miss is a brand or edge missing from the data, listed in `eval/HELDOUT-MISSES.md`.
- **45.9%–59.7% fewer LLM prompt tokens** with Relate TOON vs JSON (`agent/TOON_BENCHMARK.md`).
- **72 Python `pytest` tests** (48 in `tests/` + 24 in `agent/tests/`) + **27 TypeScript Vitest tests** (`web/tests/`, 11 test files) pass 100% offline.

---

## What's Next

- Expand coverage to pediatric syrups, eye/ear drops, and additional CDSCO combination strips.
- Add Hindi, Telugu, Tamil, and Marathi voice input for elderly caregivers.
- One-click `.rl` household snapshot export/import directly from the browser for sharing with family doctors.

---

## Built With
`relate` · `neo4j` · `cypher` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity`
