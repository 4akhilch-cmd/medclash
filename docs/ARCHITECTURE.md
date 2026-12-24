# MedClash Architecture

MedClash is **one Relate graph for any family's medicine cabinet**. The shared knowledge layer (ingredients, enzymes, classes, interactions, foods) is country-neutral; a per-country *pack* adds the local brands and a demo household. Two packs ship today: **United States** (Tylenol + NyQuil as the opening example) and **India** (the hardest case: one ingredient, hundreds of brands, e.g. Dolo 650 + Sinarest).

The core idea: **one single-file Relate graph per pack (`data/medclash.rl` for India, `data/medclash-us.rl` for the US) and one shared Cypher query set (`queries/*.cypher`) power three front-ends** — a Python CLI, a caregiver assistant over Relate's MCP server, and a browser app using `@relate/relate-wasm` (with an India / United States switch and an optional Google Gemini AI second opinion reconciled against the graph).

## System Diagram

```mermaid
flowchart LR
    subgraph Sources["Curated Open Data"]
        CSV["India + US brand packs<br/>FDA CYP Enzyme Table<br/>DailyMed / FDA / EMA Labels"]
    end

    subgraph Build["Deterministic Build"]
        BP["data/build.py<br/>64-dim char-trigram vectors<br/>brand_vec cosine index"]
    end

    subgraph Store["Relate Single-File Store"]
        RL[("data/medclash.rl<br/>Knowledge + Household Memory<br/>ACID WAL transactions")]
        EXP["data/export/medclash.cypher<br/>+ stats.json"]
    end

    subgraph Queries["Shared Cypher Query Set (queries/*.cypher)"]
        Q["duplicate_ingredient · same_class<br/>enzyme_clash · direct_interaction<br/>safer_swap (NOT EXISTS)<br/>find_brand (VECTOR INDEX)<br/>household_cabinet · high_risk_cabinet"]
    end

    subgraph FrontEnds["Three Front-Ends (No Paid APIs)"]
        CLI["1. Python CLI<br/>python -m medclash check ..."]
        MCP["2. Relate MCP + Caregiver Agent<br/>relate serve --mcp stdio<br/>agent/ask.py (--offline | --gemini)"]
        WEB["3. Browser App<br/>@relate/relate-wasm + Cytoscape.js<br/>On-device graph + optional Gemini second opinion"]
    end

    CSV --> BP --> RL
    BP --> EXP
    RL --> CLI
    RL --> MCP
    EXP --> WEB
    Q -.-> CLI
    Q -.-> MCP
    Q -.-> WEB
```

![MedClash Architecture Diagram](img/architecture.svg)

## Graph model and counts

Counts come from `data/export/packs/{in,us}/stats.json` (current build). Both packs share 139 ingredients, 6 enzymes, 12 foods, 224 Indian and 120 US meals, 55 drug classes and 23 conditions; only brands, `CONTAINS` edges and the demo household differ.

| | India pack (`data/medclash.rl`) | US pack (`data/medclash-us.rl`) |
|---|---:|---:|
| Nodes / relationships | **1,518 / 2,264** | **1,036 / 1,623** |
| `Brand` | 1,056 | 678 |
| `Ingredient`, `Enzyme`, `Food`, `Meal`, `DrugClass`, `Condition`, `Person` | 139, 6, 12, 224, 55, 23, 3 | 139, 6, 12, 120, 55, 23, 3 |
| `CONTAINS {mg}` | 1,559 | 968 |
| `TAKES` | 11 | 12 |
| Brands containing paracetamol / acetaminophen | 77 | 63 |

Shared edges (identical in both): `METABOLIZED_BY` 58, `INHIBITS` 18, `INDUCES` 8, `IN_CLASS` 110, `USED_FOR` 47, `INTERACTS_WITH` 285 (248 between medicines or supplements, 37 with food), `SPACE_APART` 25.

Schema: `CREATE GRAPH TYPE medclash_schema` (65 constraints) plus 4 uniqueness constraints = 69 constraints and 6 named indexes (`relate info --database ./data/medclash.rl`): `brand_ft` (fulltext), `brand_vec` (64-dim cosine vector), and four uniqueness-backed indexes.

```mermaid
flowchart LR
    B[Brand] -->|CONTAINS mg| I[Ingredient]
    I -->|IN_CLASS| C[DrugClass]
    C -->|USED_FOR| D[Condition]
    I -->|METABOLIZED_BY| E[Enzyme]
    I -->|INHIBITS / INDUCES| E
    F[Food] -->|INHIBITS / INTERACTS_WITH| E
    I -->|INTERACTS_WITH| I
    I -->|SPACE_APART| F
    P[Person] -->|TAKES| B
```

## Key Architectural Decisions

### 1. Single-File Mode (`data/medclash.rl`, plus `data/medclash-us.rl` for the US pack)
- **Knowledge + Household Memory in one artifact:** Both the pharmacological graph (`Brand → Ingredient → Enzyme / DrugClass / Condition`) and the family's live cabinet (`Person -[:TAKES]-> Brand`) live inside one portable `.rl` file.
- **Transactional memory:** When a caregiver tells the assistant `"Mom started Crocin Cold & Flu"`, `agent/ask.py` writes `(:Person {name:'Mom'})-[:TAKES]->(:Brand {key:'crocincold&flu'})` in an ACID Relate transaction (`commit()` / `rollback()`), then immediately re-runs the clash queries. Because it is stored in the `.rl` file, every subsequent CLI, MCP, or agent run sees the updated household state.
- **Deterministic & inspectable:** `python data/build.py` rebuilds `data/medclash.rl`, `data/medclash-us.rl`, and `data/export/` deterministically from the versioned CSVs in `data/`.

### 2. Shared Query Set (`queries/*.cypher`) & Parity
All 15 named Cypher 25 queries live in `queries/` and return structured rows including the path steps (`[{label, name}, {rel}, ...]`) and regulatory `source` citations (FDA/DailyMed, NIH, or EMA/UK EMC/CDSCO for non-US drugs):

| Query | Relate Feature Used | Purpose |
|---|---|---|
| `duplicate_ingredient.cypher` | 2-hop traversal + aggregation | Flags brands sharing an active ingredient (e.g. Paracetamol in Dolo 650 + Sinarest) and sums mg vs `max_daily_mg`. |
| `same_class.cypher` | 4-hop traversal | Flags two different ingredients in the same `DrugClass` (e.g. Ibuprofen + Aspirin both in `NSAID`). |
| `enzyme_clash.cypher` | Multi-label traversal (`Ingredient\|Food`) | Flags CYP substrate vs inhibitor/inducer clashes (e.g. `Atorva 10 → Atorvastatin → CYP3A4 ← Grapefruit juice`). |
| `blocked_escape.cypher` | Multi-enzyme `all(EXISTS)` traversal | Flags medicines whose every modelled CYP clearance route is inhibited simultaneously. |
| `direct_interaction.cypher` | 3-hop undirected relationship traversal | Flags documented drug-drug interactions (`INTERACTS_WITH`) with severity, effect, and regulatory source. |
| `food_interaction.cypher`, `spacing.cypher`, `timetable.cypher` | `INTERACTS_WITH` & `SPACE_APART` traversals | Flags food-drug clashes, dose spacing hours, and a conflict-free daily schedule. |
| `safer_swap.cypher`, `high_risk_cabinet.cypher` | `NOT EXISTS` negative pattern filtering | Finds alternatives sharing `DrugClass`/`Condition` with no clash path in our data; refuses swaps on high-risk cabinets. |
| `find_brand.cypher`, `find_brand_hybrid.cypher`, `likely_ingredient.cypher` | `VECTOR INDEX` + `FULLTEXT INDEX` | Typo-tolerant brand lookup using a 64-dim L2-normalised character-trigram vector (`brand_vec`) and `brand_ft`. |
| `household_cabinet.cypher` | Household memory read | Reads all `(:Person)-[:TAKES]->(:Brand)` edges for Grandpa, Mom, Dad, or any added member. |

A pytest parity suite checks that the browser export (`@relate/relate-wasm`) and `data/medclash.rl` return identical clash results across test cabinets.

### 3. Hybrid Vector + Graph Search (Py/TS Parity)
Indian brand names are frequently misspelled (`"Bruffen"`, `"Doloo"`, `"Atorva"`). Both Python (`data/`, `agent/`) and TypeScript (`web/`) implement the exact same 64-dim MD5 character-trigram L2-normalised vector function, stored on `(:Brand {vec})` and indexed by `brand_vec` (`cosine`). Relate runs the vector `SEARCH` directly inside Cypher and immediately joins `(b)-[:CONTAINS]->(i:Ingredient)`.

### 4. "AI Proposes, the Graph Proves" (Browser Second Opinion + Relate MCP + `agent/ask.py`)
- **Browser AI second opinion (`web/src/secondOpinionClient.ts`, `web/src/secondOpinionReconcile.ts`):** Only runs when the user clicks **Get an AI second opinion**. Sends only medicine and food names (no personal names, ages, doses, or photos) to Google Gemini through a small server function (trying `gemini-3.5-flash-lite` first, falling back to a labelled recorded real response if busy), then reconciles every AI finding against the local Relate graph: *confirmed by both*, *AI only, not verified*, or *graph only*.
- **Relate MCP server (`agent/mcp.json`):** Exposes `data/medclash.rl` to any MCP client via `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe`. Verified end-to-end by `agent/mcp_smoke.py` (`agent/mcp_smoke.out.txt`).
- **Caregiver Assistant (`agent/ask.py`):** Never generates free-form Cypher. Every answer executes only the named queries in `queries/`, quotes the exact Relate path(s) and regulatory `source` citations, suggests `NOT EXISTS`-verified alternatives (or refuses on high-risk cabinets), refuses to guess when no path exists (`"I found no path for that in my data"`), never calls anything `"safe"`, and appends the medical disclaimer.
- **No key needed by default:** Local checking, strip scanning, and `agent/ask.py` run with zero API keys (`--offline`). Optional `--gemini` CLI mode uses free-tier Gemini (`GEMINI_API_KEY`) strictly to phrase the already-verified tool results.

*Information only, not medical advice. Data has not yet been reviewed by a licensed pharmacist.*
