# MedClash

**Live Demo:** `LIVE_URL` · **90-Second Demo Video:** `VIDEO_URL` · **Judge Guide (1 / 3 / 5-min):** [`JUDGES.md`](JUDGES.md)

**Type the medicines in your family's cupboard by their Indian brand names. MedClash shows hidden clashes as graph paths you can see and verify, and an AI caregiver assistant answers "can Mom take this?" by quoting a Relate path — never from memory.**

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

## Use case

In India, [49% of adults aged 60+ experience polypharmacy](https://pmc.ncbi.nlm.nih.gov/articles/PMC8173298/), [53.57% self-medicate](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579319/), and CDSCO has banned hundreds of irrational fixed-dose combinations ([156 more in August 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11970505/)). In MedClash's curated dataset alone, **77 of 1,026 Indian brands** contain Paracetamol under different names — so buying **Dolo 650** and **Sinarest** at separate counters can quietly reach **4,100 mg/day** (above the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information)) unless a graph (`Brand → Ingredient → Enzyme / DrugClass`) exposes the path.

MedClash solves this with a local, offline-first property graph built on **Relate by Neo4j**:
- **Caregiver browser app (`@relate/relate-wasm`):** Fuzzy-search Indian brand names, toggle foods (grapefruit, alcohol), switch household members (Grandpa, Mom, Dad), inspect every clash as a Cytoscape.js graph path with **"Show Cypher"** and FDA source links, and view zero-clash alternatives.
- **Caregiver AI assistant (`agent/ask.py`) + Relate MCP (`agent/mcp.json`):** Runs only named Cypher queries over the same `.rl` file, quotes the exact graph path for every claim, and records household updates (`"Mom started Crocin Cold & Flu"`) as persistent `TAKES` edges in Relate transactions.
- **Zero paid APIs, zero keys required:** Everything runs 100% offline out of the box (free-tier Gemini is an optional phrasing upgrade via `--gemini`).

### How MedClash differs

- **Indian brand-name resolution:** Maps 1,026 verified Indian brand names (`Dolo 650`, `Sinarest`, `Voveran 50`, `Telma-H`, `Ecosprin-AV 75`) directly to their active ingredients and strengths.
- **Duplicate-ingredient overdose sums:** Aggregates daily milligram totals across separate strips (e.g., `Dolo 650` + `Sinarest` reaching 4,100 mg/day vs. the 4,000 mg/day FDA adult paracetamol limit).
- **Persistent household memory:** Stores `(:Person)-[:TAKES]->(:Brand)` edges inside the exact same `.rl` graph as the medical knowledge, updated in ACID transactions.
- **Caregiver AI with path proofs:** Never writes free-form Cypher and never guesses from memory — every claim quotes a verified multi-hop Relate path and primary FDA/DailyMed source.
- **Medicine-strip scan & Indian languages:** Built for real Indian family caregivers with browser strip OCR scanning and multilingual UI support.

## How it uses Relate

- **Mode:** Single file (`data/medclash.rl`)
- **Why this mode:** One portable `.rl` file holds both the curated pharmacological knowledge graph (`Brand → Ingredient → Enzyme / DrugClass`) and the household's transactional memory (`Person -[:TAKES]-> Brand`). It can be committed to git, inspected directly, served over Relate's built-in MCP server (`relate serve --database ./data/medclash.rl --mcp stdio`), queried by the Python CLI, and exported cleanly to `@relate/relate-wasm` for the static browser app.
- **Relate capabilities used:**
  - Multi-hop Cypher 25 path traversals (2–4 hops) across all **12 shared named queries** (`duplicate_ingredient`, `same_class`, `enzyme_clash`, `direct_interaction`, `blocked_escape`, `food_interaction`, `safer_swap`, `spacing`, `timetable`, `find_brand`, `find_brand_hybrid`, `household_cabinet`)
  - `NOT EXISTS` negative pattern filtering (`safer_swap.cypher`) to verify alternatives with no clash found in our data
  - Dose-spacing & graph-generated daily pill timetable (`SPACE_APART` edges across medicines and Indian diet items: `spacing.cypher`, `timetable.cypher`)
  - Hybrid `FULLTEXT INDEX` (`brand_ft`) + `VECTOR INDEX` (`brand_vec`, 64-dim cosine char-trigram embeddings) for typo-tolerant Indian brand lookup (`find_brand_hybrid.cypher`, `find_brand.cypher`)
  - 4 `UNIQUE` constraints plus 65 `CREATE GRAPH TYPE` schema constraints (69 in total) + ACID WAL transactions (`commit` / `rollback`) with concurrent writer-lease sync (`scripts/family_sync.py`) for persistent household memory (`(:Person)-[:TAKES]->(:Brand)`)
  - Built-in **Relate MCP server** (`relate serve --mcp stdio --read-only --safe`, configs in `agent/mcp/` + live transcript in [`agent/mcp/TRANSCRIPT.md`](agent/mcp/TRANSCRIPT.md)), **TOON** compact LLM output (`--toon`), **`relate skill install`**, bidirectional **Neo4j Bolt bridge** (`scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py`), and **`@relate/relate-wasm`** in-browser execution with OPFS persistence (`opfs://medclash`)

> Full feature-by-feature Relate proof table with live commands: **[`docs/RELATE.md`](docs/RELATE.md)**

### What the graph models

**Nodes (1,233 total)**
- `(:Brand {name, key, manufacturer, form, source, vec})` (1,026) — Indian brand names with 64-dim `FLOAT32` char-trigram hash vectors (`brand_vec` cosine index) and full-text index (`brand_ft`)
- `(:Ingredient {name, key, max_daily_mg, source})` (113) — Generic active ingredients (e.g. `Paracetamol`, `Ibuprofen`, `Atorvastatin`)
- `(:Enzyme {name})` (6) — Hepatic CYP enzymes (`CYP1A2`, `CYP2C9`, `CYP2C19`, `CYP2D6`, `CYP2E1`, `CYP3A4`)
- `(:Food {name, key})` (7) — Interacting foods & Indian diet items (`Alcohol`, `Chai / coffee (caffeine)`, `Grapefruit juice`, `Leafy greens (palak / spinach / methi)`, `Milk curd & dairy (calcium)`, `St John's wort`, `Tobacco smoke`)
- `(:DrugClass {name})` (55) — Pharmacological classes (`NSAID`, `Statin`, `PPI`, `ARB`, `Antiplatelet`, …)
- `(:Condition {name})` (23) — Common uses (`Fever & Pain`, `Cold & Allergy`, `Acidity / GERD`, `Blood Pressure`, `Cholesterol`, …)
- `(:Person {name, age})` (3) — Demo household members (`Grandpa`, `Mom`, `Dad`)

**Relationships (1,833 total across 9 types)**
- `(:Brand)-[:CONTAINS {mg}]->(:Ingredient)` (1,453)
- `(:Ingredient)-[:METABOLIZED_BY {role: 'major'|'minor', source}]->(:Enzyme)` (62)
- `(:Ingredient|Food)-[:INHIBITS {strength: 'strong'|'moderate'|'weak', source}]->(:Enzyme)` (18)
- `(:Ingredient|Food)-[:INDUCES {strength, source}]->(:Enzyme)` (8)
- `(:Ingredient)-[:IN_CLASS]->(:DrugClass)` (110)
- `(:DrugClass)-[:USED_FOR]->(:Condition)` (47)
- `(:Ingredient|Food)-[:INTERACTS_WITH {severity: 'major'|'moderate', effect, source}]->(:Ingredient)` (111: 100 drug-drug + 11 food-drug)
- `(:Ingredient)-[:SPACE_APART {hours, reason, source}]->(:Ingredient|Food)` (13: 8 drug-drug + 5 drug-food)
- `(:Person)-[:TAKES {dose, since}]->(:Brand)` (11)

## Setup and run

**Live browser demo (Relate WASM, zero install):** `LIVE_URL`

**3 commands to a first result (offline, zero API keys):**

```bash
# 1. Create venv and install medclash + dependencies
python -m venv .venv
.venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install relate-db==1.6.0 -e . pytest mcp google-genai

# 2. Inspect Grandpa's household cabinet, dose spacing, and daily timetable via the CLI
python -m medclash household Grandpa
python -m medclash spacing "Thyronorm 50" "Pan 40" --food dairy --food caffeine
python -m medclash timetable Grandpa

# 3. Ask the caregiver assistant (quotes exact Relate paths + FDA sources + swap; add --explain or --toon)
python agent/ask.py --explain "Can Grandpa take Brufen for knee pain?"
python agent/ask.py --toon "Can Grandpa take Brufen for knee pain?"
```

### Run the browser app locally (`@relate/relate-wasm`)

```bash
cd web && npm install && npm run dev
```

### Try household memory & Relate MCP

```bash
# Persist a new medicine in a Relate transaction + immediate clash re-check
python agent/ask.py "Mom started Crocin Cold & Flu"

# Demonstrate concurrent ACID WAL transactions from two family caregivers without clobbering
python scripts/family_sync.py
```

Install the Relate CLI before running the MCP smoke test:

```powershell
# Windows (PowerShell)
irm https://relatedb.ai/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://relatedb.ai/install.sh | sh
```

Then verify MCP connectivity over `relate serve --mcp stdio`:

```bash
# Connect as an MCP client to `relate serve --mcp stdio`
python agent/mcp_smoke.py

# Optional: use free-tier Gemini to phrase the same tool-grounded paths
GEMINI_API_KEY=your_free_key python agent/ask.py --gemini "Can Dad have grapefruit juice with Atorva 10?"
```

To connect any MCP-compatible AI client directly to `data/medclash.rl`, copy [`agent/mcp.json`](agent/mcp.json) into your client's MCP config. See [`agent/README.md`](agent/README.md) for details.

### Serve over HTTP / Bolt / MCP, TOON output, and Relate Skill

One `relate serve` command exposes `data/medclash.rl` simultaneously over the **HTTP Query API v2**, **Bolt** (for Neo4j drivers/Browser), and **Streamable HTTP MCP**:

```bash
# Serve HTTP Query API v2 (:7474), Streamable HTTP MCP (:8000), and Bolt (:7687)
relate serve --database ./data/medclash.rl --http 7474 --mcp 8000 --bolt 7687 --read-only --safe --auth none
```

Query `data/medclash.rl` directly from the CLI in token-compact **TOON** format (`--toon`, ideal for agent context windows):

```bash
relate --database ./data/medclash.rl --read-only --toon query \
  "MATCH (p:Person)-[:TAKES]->(b:Brand) RETURN p.name AS person, b.name AS brand ORDER BY p.name, b.name LIMIT 15"
```

```text
rows[11]{person,brand}:
  Dad,Atorva 10
  Dad,Clopilet 75
  Dad,Omez 20
  Grandpa,Ecosprin 75
  Grandpa,Glycomet 500
  Grandpa,Lasix 40
  Grandpa,Telma 40
  Grandpa,Voveran 50
  Mom,Dolo 650
  Mom,Pan 40
  Mom,Sinarest
```

Install Relate's embedded agent skill bundle into detected coding agents (`relate skill list` to inspect):

```bash
relate skill install
```

## Where the data lives

- **Committed Relate store:** `data/medclash.rl` (single-file mode, 1,233 nodes, 1,833 relationships, ready to query immediately).
- **Browser WASM export:** `data/export/medclash.cypher` and `data/export/stats.json`.
- **Shared Cypher query set:** `queries/*.cypher` (**12 named queries** shared by CLI, MCP/agent, and browser).
- **Rebuild deterministically from CSVs:**
  ```bash
  python data/build.py
  ```

## Why a graph?

Flat lookup tables check one pair of generics at a time; vector search alone retrieves similar text without proving a mechanism. In MedClash, **every warning is a verifiable multi-hop path** in Relate.

**Reproducible 40-case offline ablation benchmark (`python eval/benchmark.py`, [`eval/RESULTS.md`](eval/RESULTS.md)):** **MedClash on Relate scores 40/40 (100.0%)** — **34/34 clashes & spacing rules caught, 0 missed, 0 false alarms, 30/30 traps passed** (`p50` about 85 ms on a developer laptop; run it yourself for your machine) vs **9/40 (22.5%)** for a flat pairwise generic interaction table (**5/34 caught, 29 missed, 0/30 traps passed**). **Held-out (30 unseen cases, `eval/heldout.jsonl`): 17/30 (56.7%)** vs 8/30 (26.7%) flat, reported next to the tuned score on purpose. All 13 misses are brands or edges missing from the data, not rule failures; each is triaged in [`eval/HELDOUT-MISSES.md`](eval/HELDOUT-MISSES.md).

Running `python -m medclash household all` against `data/medclash.rl` surfaces verifiable multi-hop paths across all 5 clash rules for the demo household (Mom, Grandpa, Dad):

```text
=== Household Cabinet: Mom ===
Brands: dolo650, pan40, sinarest

  1. [DUPLICATE_INGREDIENT] (MAJOR)
     Explain: Both Dolo 650 and Sinarest contain Paracetamol, adding up to 4100 mg/day (adult limit: 4000 mg/day).
     Path:   Dolo 650 -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest
     Source: https://www.fda.gov/drugs/information-drug-class/acetaminophen-information

=== Household Cabinet: Grandpa ===
Brands: ecosprin75, glycomet500, lasix40, telma40, voveran50

  1. [DIRECT_INTERACTION] (MAJOR)
     Explain: Ecosprin 75 (Aspirin) and Voveran 50 (Diclofenac) interact directly: Combining aspirin with diclofenac increases gastrointestinal bleeding and ulceration risk.
     Path:   Ecosprin 75 -[CONTAINS]-> Aspirin -[INTERACTS_WITH]-> Diclofenac <-[CONTAINS]- Voveran 50
     Source: https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=diclofenac

  4. [SAME_CLASS] (MAJOR)
     Explain: Ecosprin 75 (Aspirin) and Voveran 50 (Diclofenac) are both NSAID medicines, so taking them together doubles side-effect risk.
     Path:   Ecosprin 75 -[CONTAINS]-> Aspirin -[IN_CLASS]-> NSAID <-[IN_CLASS]- Diclofenac <-[CONTAINS]- Voveran 50
     Source: https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=aspirin

=== Household Cabinet: Dad ===
Brands: atorva10, clopilet75, omez20

  2. [ENZYME_CLASH] (MAJOR)
     Explain: Omez 20 (Omeprazole) blocks the CYP2C19 enzyme that processes Clopidogrel in Clopilet 75, altering how strongly Clopilet 75 works.
     Path:   Clopilet 75 -[CONTAINS]-> Clopidogrel -[METABOLIZED_BY]-> CYP2C19 <-[INHIBITS]- Omeprazole <-[CONTAINS]- Omez 20
     Source: https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers
```

Food-enzyme paths work through the same multi-label `Ingredient|Food` traversal (`python -m medclash check "Atorva 10" --food grapefruit` → `Atorva 10 -[CONTAINS]-> Atorvastatin -[METABOLIZED_BY]-> CYP3A4 <-[INHIBITS]- Grapefruit juice`), and `safer_swap.cypher` uses `NOT EXISTS` to verify alternatives with no clash found in our data.

### Relate features used

| Relate Feature | Where MedClash Uses It |
|---|---|
| **Single-file store** | `data/medclash.rl` holds both the pharmacological graph and household `(:Person)-[:TAKES]->(:Brand)` memory in one portable git-tracked file. |
| **WASM (`@relate/relate-wasm`) + OPFS** | `web/` loads `data/export/medclash.cypher` in-browser (with OPFS worker persistence) and runs the shared Cypher queries with zero backend. |
| **MCP server (`relate serve --mcp stdio`)** | `agent/mcp/` (`antigravity.mcp.json`, `vscode.mcp.json`, `cursor.mcp.json`), `agent/mcp_smoke.py`, and [`agent/mcp/TRANSCRIPT.md`](agent/mcp/TRANSCRIPT.md) expose `data/medclash.rl` over stdio (`--read-only --safe`) to any MCP client. |
| **TOON output (`--toon`) & Agent Skill** | `agent/ask.py --toon` / `--gemini` uses Relate-style TOON (**45.9%–59.7%** fewer tokens vs JSON, [`agent/TOON_BENCHMARK.md`](agent/TOON_BENCHMARK.md)); `relate skill install` enables autonomous discovery ([`agent/SKILL_DISCOVERY.md`](agent/SKILL_DISCOVERY.md)). |
| **Hybrid Fulltext + Vector index (`brand_ft`, `brand_vec`)** | Fulltext + 64-dim cosine char-trigram embeddings on `(:Brand {vec})` power typo-tolerant Indian brand search (`find_brand_hybrid.cypher`, `find_brand.cypher`) in Python and TypeScript. |
| **ACID WAL transactions, `(:CheckRun)` provenance & concurrent sync** | `agent/ask.py` persists `TAKES` edges and `(:CheckRun)` audit provenance (`--log` / `--audit`) with `commit()` / `rollback()`, and `scripts/family_sync.py` verifies two caregivers updating the same `.rl` concurrently without clobbering. |
| **Obsidian Markdown vault export (`[[wikilinks]]`)** | `scripts/export_vault.py` exports a household to Obsidian Markdown notes with `[[wikilinks]]` (or full-graph native `relate clone --to-snapshot-format markdown` via `--native`). |
| **`NOT EXISTS` filtering & `SPACE_APART` scheduling** | `queries/safer_swap.cypher` proves zero-clash alternatives; `queries/spacing.cypher` and `queries/timetable.cypher` schedule pills around Indian diet items (`dairy`, `caffeine`, `leafygreens`). |
| **Parameterised Cypher (12 shared queries)** | All 12 queries in `queries/*.cypher` use named parameters (`$brands`, `$foods`, `$person`, `$qvec`) — the caregiver agent never writes free-form Cypher. |
| **Bidirectional Neo4j Bolt bridge** | `scripts/push_to_neo4j.py` (all 1,233 nodes & 1,833 rels) and `scripts/pull_from_neo4j.py` (pull a scoped subgraph back into a standalone `.rl`). |

## Architecture & Screenshots

![MedClash Architecture](docs/img/architecture.svg)

Full Relate feature matrix: **[`docs/RELATE.md`](docs/RELATE.md)** · Architecture & Mermaid diagram: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · 90-second demo script: [`docs/DEMO.md`](docs/DEMO.md) · Optional Neo4j Bolt bridge: [`docs/NEO4J.md`](docs/NEO4J.md)

### Browser App Screenshots (`@relate/relate-wasm`)

| Household Clash Paths (Grandpa) | Show Cypher Proof |
|---|---|
| ![Grandpa clashes](docs/img/web-grandpa-clashes.png) | ![Show Cypher](docs/img/web-show-cypher.png) |

| Zero-Clash Swaps (`NOT EXISTS`) | Interactive Graph Explorer |
|---|---|
| ![Safer swaps](docs/img/web-safer-swaps.png) | ![Graph explorer](docs/img/web-graph-explorer.png) |

## Data sources and licences

Every enzyme and interaction edge in the graph carries a `source` property pointing to its primary reference:
- **Indian medicine brand-to-ingredient mappings:** Public Indian medicines datasets / CDSCO & pharmacy listings (open data, cited per brand).
- **CYP450 substrates, inhibitors, and inducers:** U.S. FDA *Drug Development and Drug Interactions: Table of Substrates, Inhibitors and Inducers* (`fda.gov`, public domain).
- **Direct drug-drug interactions & `max_daily_mg`:** U.S. FDA Drug Labels / openFDA `drug/label` API (CC0 / public domain).
- **Full source, licence, and clinical audit trails:** See [`data/raw/LICENSES.md`](data/raw/LICENSES.md), [`data/raw/SOURCES.md`](data/raw/SOURCES.md), and [`data/AUDIT.md`](data/AUDIT.md). Automated CI checks run via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Disclosure

MedClash uses only open, cited data (see above). No patient data is collected, stored remotely or sent anywhere: the default mode makes zero network calls and needs no API keys. The optional `--gemini` phrasing mode sends only the already-computed evidence payload (never free-form Cypher) to the Gemini API when you supply your own key. The `relate-db==1.6.0` package is pinned in `requirements.txt` and `pyproject.toml`; install it with `pip install -r requirements.txt` (or `pip install relate-db==1.6.0`).

## Disclaimer

**Information only, not medical advice. Check with your doctor or pharmacist.** MedClash never labels any combination "safe" — when no interaction path exists in the curated dataset, it reports *"no clash found in our data"*.

---

Built with **Google Antigravity** and **Relate by Neo4j**. Licensed under the [MIT License](LICENSE).
