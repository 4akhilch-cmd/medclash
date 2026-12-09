# MedClash — Devpost Submission

## Tagline
Spot hidden Indian medicine clashes as Relate graph paths

*(57 characters)*

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

---

## Inspiration

*[FOUNDER STORY PLACEHOLDER: Insert 2–3 sentences about the real moment in your family — e.g., checking your grandparent's or parent's medicine box and discovering two different Indian brand strips with the same active ingredient or a hidden interaction.]*

Across India, family caregivers routinely juggle 5+ daily medicines for elderly parents across prescriptions and OTC strips. **Dolo 650**, **Crocin Cold & Flu**, and **Sinarest** carry completely different brand names, yet all three contain **Paracetamol** — making it alarmingly easy to cross the 4,000 mg/day FDA adult limit without realizing it. Western checkers don't recognize Indian brands, flat drug tables miss multi-hop enzyme pathways, and general chatbots guess without showing their working.

---

## What It Does

MedClash turns a family's medicine box into an offline-first property graph powered by **Relate by Neo4j**. One single-file store (`data/medclash.rl`) and **12 shared parameterised Cypher queries** power three zero-key surfaces:

1. **Zero-backend browser app (`@relate/relate-wasm` + OPFS):**
   - Search **800 verified Indian brands** with typo tolerance (`Bruffen`, `Doloo`) or **scan medicine strips offline** with Tesseract.js OCR.
   - Trace **6 multi-hop clash & spacing rules** as interactive Cytoscape.js paths: duplicate ingredient (with daily mg sum), same drug class, CYP450 enzyme clashes (drugs + foods), direct drug & Indian diet interactions (`grapefruit`, `alcohol`, `dairy`, `leafygreens`, `caffeine`), `blocked_escape` (every CYP clearance route inhibited), and `SPACE_APART` dose spacing + daily pill timetable.
   - Click **Show Cypher** + **Under the hood** for exact queries and millisecond timings, click **Apply swap** on `NOT EXISTS`-verified alternatives with no clash found in our data, toggle **English / हिन्दी / తెలుగు**, and export a **Doctor Visit Sheet** (Print/PDF or WhatsApp text).
2. **Grounded Caregiver Assistant (`agent/ask.py`) + Relate MCP (`agent/mcp/`):**
   - Runs offline by default (optional free-tier `--gemini` phrasing using compact **TOON** context, saving **45.9%–59.7%** tokens vs JSON). Calls only named Cypher queries, refuses to hallucinate on unknown brands, prints exact Relate queries + ms timings via `--explain`, emits `--toon` tables, and persists household updates (`"Mom started Crocin Cold & Flu"`) as ACID `(:Person)-[:TAKES]->(:Brand)` edges (verified under concurrent caregivers in `scripts/family_sync.py`).
3. **Python CLI + Bidirectional Neo4j Bridge (`scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py`):**
   - Inspect cabinets (`python -m medclash household`), check Indian diet dose spacing (`medclash spacing`), generate a daily pill schedule (`medclash timetable`), query in compact `--toon` format, install Relate's agent skill (`relate skill install`), serve over HTTP/Bolt/MCP (`relate serve`), or push/pull the exact graph (all **924 nodes** and **1,271 relationships**) with Neo4j Aura Free or local Neo4j (`docs/NEO4J.md`).

---

## How Relate Is Used (Feature → File)

| Relate Capability | Exact File(s) in Repo |
|---|---|
| **Single-file `.rl` store** (924 nodes, 1,271 relationships: 800 Brands, 68 Ingredients, 6 CYP Enzymes, 7 Foods, 27 DrugClasses, 13 Conditions, 3 Persons) | `data/medclash.rl`, `data/build.py`, `data/export/stats.json` |
| **12 shared Cypher 25 queries** (5 clash rules + `food_interaction`, `spacing`, `timetable`, `safer_swap`, `find_brand`, `find_brand_hybrid`, `household_cabinet`) | `queries/*.cypher` (all 12 files) |
| **`NOT EXISTS` zero-clash swap proof** | `queries/safer_swap.cypher` |
| **`SPACE_APART` dose spacing & daily timetable** (10 edges across drugs & Indian diet items) | `queries/spacing.cypher`, `queries/timetable.cypher`, `data/medclash/timetable.py` |
| **Hybrid `FULLTEXT` (`brand_ft`) + `VECTOR` (`brand_vec`, 64-dim cosine) search** | `queries/find_brand_hybrid.cypher`, `queries/find_brand.cypher`, `data/medclash/trigram.py`, `web/src/trigram.ts` |
| **4 `UNIQUE` constraints + concurrent ACID WAL transactions** | `data/build.py`, `agent/tools.py`, `scripts/family_sync.py`, `web/src/db.ts` |
| **In-browser `@relate/relate-wasm` + OPFS Web Worker + engine telemetry** | `web/src/db.ts`, `web/src/opfsSync.ts`, `web/src/relateOpfs.worker.ts` |
| **Built-in Relate MCP server (`--mcp stdio --read-only --safe`) + live transcript** | `agent/mcp/*.json`, `agent/mcp_smoke.py`, `agent/mcp/TRANSCRIPT.md` |
| **TOON compact LLM output (`--toon`) + `relate skill install`** | `agent/toon.py`, `agent/TOON_BENCHMARK.md`, `agent/SKILL_DISCOVERY.md` |
| **"Show your working" query timings (`--explain`)** | `agent/ask.py`, `agent/tools.py` |
| **Bidirectional Neo4j Bolt bridge (push all 924 nodes & 1,271 rels + subgraph pull)** | `scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py`, `docs/NEO4J.md`, `docs/RELATE.md` |

---

## Challenges We Ran Into

- **Cypher relationship isomorphism blocking same-class swaps:** A single `MATCH` over `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` silently blocked valid same-class swaps (`Atorva 10 → Rosuvas 10`). Splitting into two `MATCH` clauses unlocked same-class swaps across CLI, agent, and browser.
- **Clinical guardrails on Indian combinations:** Low-dose cardiac aspirin (`Ecosprin 75`) is chemically an NSAID; separating `Antiplatelet` / `Heart Protection` prevented suggesting paracetamol for cardiac protection or `Ecosprin 75` for fever.
- **Data hygiene at 800-brand scale:** Scanning 253,973 rows from the MIT Indian Medicine Dataset required strict automatic composition parsing + `max_daily_mg` dose-sanity validation (`data/curate_brands.py`), rejecting 215 dose-typo rows and 66,000+ unmapped/partial rows (`data/DECISIONS.md`, `data/AUDIT.md`).
- **Python / TypeScript vector parity:** Matching 64-dim MD5 char-trigram embeddings bit-for-bit (`queries/trigram_examples.json`) and verifying 10-cabinet WASM-vs-`.rl` parity.

### Proof in Numbers
- **64% missed by flat pairwise tables** across the 3 demo cabinets with food interactions (`JUDGES.md`).
- **45.9%–59.7% fewer LLM prompt tokens** with Relate TOON vs JSON (`agent/TOON_BENCHMARK.md`).
- **44 Python `pytest` tests** (`tests/` + `agent/tests/`) + **25 TypeScript Vitest tests** (`web/tests/`, 10 test files) pass 100% offline.

---

## What's Next

- Expand coverage to pediatric syrups, eye/ear drops, and additional CDSCO combination strips.
- Add Hindi, Telugu, Tamil, and Marathi voice input for elderly caregivers.
- One-click `.rl` household snapshot export/import directly from the browser for sharing with family doctors.

---

## Built With
`relate` · `neo4j` · `cypher` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity`
