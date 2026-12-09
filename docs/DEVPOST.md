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

MedClash turns a family's medicine box into an offline-first property graph powered by **Relate by Neo4j**. One single-file store (`data/medclash.rl`) and 9 shared parameterised Cypher queries power three zero-key surfaces:

1. **Zero-backend browser app (`@relate/relate-wasm` + OPFS):**
   - Search **800 verified Indian brands** with typo tolerance (`Bruffen`, `Doloo`) or **scan medicine strips offline** with Tesseract.js OCR.
   - Trace **5 multi-hop clash rules** as interactive Cytoscape.js paths: duplicate ingredient (with daily mg sum), same drug class, CYP450 enzyme clashes (drugs + foods like grapefruit/alcohol), direct interactions, and `blocked_escape` (every CYP clearance route inhibited).
   - Click **Show Cypher** + **Under the hood** for exact queries and millisecond timings, click **Apply swap** on `NOT EXISTS`-verified alternatives with no clash found in our data, toggle **English / हिन्दी / తెలుగు**, and export a **Doctor Visit Sheet** (Print/PDF or WhatsApp text).
2. **Grounded Caregiver Assistant (`agent/ask.py`) + Relate MCP (`agent/mcp.json`):**
   - Runs offline by default (optional free-tier `--gemini` phrasing). Calls only named Cypher queries, refuses to hallucinate on unknown brands, prints exact Relate queries + ms timings via `--explain`, and persists household updates (`"Mom started Crocin Cold & Flu"`) as ACID `(:Person)-[:TAKES]->(:Brand)` edges.
3. **Python CLI + Optional Neo4j Bridge (`scripts/push_to_neo4j.py`):**
   - Inspect cabinets via `python -m medclash`, query in compact `--toon` format, serve over HTTP/Bolt/MCP (`relate serve`), or push the exact graph to Neo4j Aura Free / local when a clinic wants a shared pharmacist dashboard (`docs/NEO4J.md`).

---

## How Relate Is Used (Feature → File)

| Relate Capability | Exact File(s) in Repo |
|---|---|
| **Single-file `.rl` store** (921 nodes, 1,245 relationships: 800 Brands, 68 Ingredients, 6 CYP Enzymes, 4 Foods, 27 DrugClasses, 13 Conditions, 3 Persons) | `data/medclash.rl`, `data/build.py`, `data/export/stats.json` |
| **5 multi-hop Cypher 25 clash rules** (`2–4` hops + `all()` blocked-escape) | `queries/duplicate_ingredient.cypher`, `queries/same_class.cypher`, `queries/enzyme_clash.cypher`, `queries/direct_interaction.cypher`, `queries/blocked_escape.cypher` |
| **`NOT EXISTS` zero-clash swap proof** | `queries/safer_swap.cypher` |
| **Hybrid `FULLTEXT` (`brand_ft`) + `VECTOR` (`brand_vec`, 64-dim cosine) search** | `queries/find_brand_hybrid.cypher`, `queries/find_brand.cypher`, `data/medclash/trigram.py`, `web/src/trigram.ts` |
| **4 `UNIQUE` constraints + ACID `TAKES` transactions** | `data/build.py`, `agent/tools.py`, `web/src/db.ts` |
| **In-browser `@relate/relate-wasm` + OPFS Web Worker + engine telemetry** | `web/src/db.ts`, `web/src/opfsSync.ts`, `web/src/relateOpfs.worker.ts` |
| **Built-in Relate MCP server (`--mcp stdio --read-only --safe`)** | `agent/mcp.json`, `agent/mcp_smoke.py` |
| **"Show your working" query timings (`--explain`)** | `agent/ask.py`, `agent/tools.py` |
| **"Connect when needed" Neo4j Bolt bridge + 3 pharmacist queries** | `scripts/push_to_neo4j.py`, `docs/NEO4J.md` |

---

## Challenges We Ran Into

- **Cypher relationship isomorphism blocking same-class swaps:** A single `MATCH` over `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` silently blocked valid same-class swaps (`Atorva 10 → Rosuvas 10`). Splitting into two `MATCH` clauses unlocked same-class swaps across CLI, agent, and browser.
- **Clinical guardrails on Indian combinations:** Low-dose cardiac aspirin (`Ecosprin 75`) is chemically an NSAID; separating `Antiplatelet` / `Heart Protection` prevented suggesting paracetamol for cardiac protection or `Ecosprin 75` for fever.
- **Data hygiene at 800-brand scale:** Scanning 253,973 rows from the MIT Indian Medicine Dataset required strict automatic composition parsing + `max_daily_mg` dose-sanity validation (`data/curate_brands.py`), rejecting 215 dose-typo rows and 66,000+ unmapped/partial rows (`data/DECISIONS.md`, `data/AUDIT.md`).
- **Python / TypeScript vector parity:** Matching 64-dim MD5 char-trigram embeddings bit-for-bit (`queries/trigram_examples.json`) and verifying 10-cabinet WASM-vs-`.rl` parity.

### Proof in Numbers
- **64% missed by flat pairwise tables** across the 3 demo cabinets with food interactions (`JUDGES.md`).
- **31 Python `pytest` tests** (`tests/` + `agent/tests/`) + **15 TypeScript Vitest tests** (`web/tests/`) pass 100% offline.

---

## What's Next

- Expand coverage to pediatric syrups, eye/ear drops, and additional CDSCO combination strips.
- Add Hindi, Telugu, Tamil, and Marathi voice input for elderly caregivers.
- One-click `.rl` household snapshot export/import directly from the browser for sharing with family doctors.

---

## Built With
`relate` · `neo4j` · `cypher` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity`
