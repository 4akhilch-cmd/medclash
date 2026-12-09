# MedClash Architecture

MedClash is built around one core idea: **one single-file Relate graph (`data/medclash.rl`) and one shared Cypher query set (`queries/*.cypher`) power three completely different front-ends** — a Python CLI, an AI caregiver assistant over Relate's MCP server, and a zero-backend WASM browser app.

## System Diagram

```mermaid
flowchart LR
    subgraph Sources["Curated Open Data"]
        CSV["Indian Brands CSV<br/>FDA CYP Enzyme Table<br/>openFDA Interaction Labels"]
    end

    subgraph Build["Deterministic Build"]
        BP["data/build.py<br/>64-dim char-trigram vectors<br/>brand_vec cosine index"]
    end

    subgraph Store["Relate Single-File Store"]
        RL[("data/medclash.rl<br/>Knowledge + Household Memory<br/>ACID WAL transactions")]
        EXP["data/export/medclash.cypher<br/>+ stats.json"]
    end

    subgraph Queries["Shared Cypher Query Set (queries/*.cypher)"]
        Q["duplicate_ingredient · same_class<br/>enzyme_clash · direct_interaction<br/>safer_swap (NOT EXISTS)<br/>find_brand (VECTOR INDEX)<br/>household_cabinet"]
    end

    subgraph FrontEnds["Three Front-Ends (Zero Paid APIs)"]
        CLI["1. Python CLI<br/>python -m medclash check ..."]
        MCP["2. Relate MCP + Caregiver Agent<br/>relate serve --mcp stdio<br/>agent/ask.py (--offline | --gemini)"]
        WEB["3. Static Browser App<br/>@relate/relate-wasm + Cytoscape.js<br/>Visual path graph + Show Cypher"]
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

## Key Architectural Decisions

### 1. Single-File Mode (`data/medclash.rl`)
- **Knowledge + Household Memory in one artifact:** Both the pharmacological graph (`Brand → Ingredient → Enzyme / DrugClass / Condition`) and the family's live cabinet (`Person -[:TAKES]-> Brand`) live inside one portable `.rl` file.
- **Transactional memory:** When a caregiver tells the assistant `"Mom started Crocin Cold & Flu"`, `agent/ask.py` writes `(:Person {name:'Mom'})-[:TAKES]->(:Brand {key:'crocincold&flu'})` in an ACID Relate transaction (`commit()` / `rollback()`), then immediately re-runs the clash queries. Because it is stored in the `.rl` file, every subsequent CLI, MCP, or agent run sees the updated household state.
- **Deterministic & inspectable:** `python data/build.py` rebuilds `data/medclash.rl` and `data/export/medclash.cypher` deterministically from the versioned CSVs in `data/`.

### 2. Shared Query Set (`queries/*.cypher`) & Parity
All 12 Cypher 25 queries live in `queries/` and return structured rows including the path steps (`[{label, name}, {rel}, ...]`) and edge `source` citations:

| Query | Relate Feature Used | Purpose |
|---|---|---|
| `duplicate_ingredient.cypher` | 2-hop traversal + aggregation | Flags brands sharing an active ingredient (e.g. Paracetamol in Dolo 650 + Sinarest) and sums mg vs `max_daily_mg`. |
| `same_class.cypher` | 4-hop traversal | Flags two different ingredients in the same `DrugClass` (e.g. Ibuprofen + Aspirin both in `NSAID`). |
| `enzyme_clash.cypher` | Multi-label traversal (`Ingredient\|Food`) | Flags CYP substrate vs inhibitor/inducer clashes (e.g. `Atorva 10 → Atorvastatin → CYP3A4 ← Grapefruit juice`). |
| `direct_interaction.cypher` | 3-hop undirected relationship traversal | Flags documented drug-drug interactions (`INTERACTS_WITH`) with severity, effect, and FDA label source. |
| `safer_swap.cypher` | `NOT EXISTS` negative pattern filtering | Finds alternatives sharing `DrugClass`/`Condition` that have zero clash paths to the rest of the cabinet or foods. |
| `find_brand.cypher` | `VECTOR INDEX` (`SEARCH ... LIMIT`) | Fuzzy brand lookup using a 64-dim L2-normalised character-trigram hash vector (`brand_vec`). |
| `household_cabinet.cypher` | Household memory read | Reads all `(:Person)-[:TAKES]->(:Brand)` edges for Grandpa, Mom, Dad, or any added member. |

A pytest parity suite checks that the browser export (`@relate/relate-wasm`) and `data/medclash.rl` return identical clash results across test cabinets.

### 3. Hybrid Vector + Graph Search (Py/TS Parity)
Indian brand names are frequently misspelled (`"Bruffen"`, `"Doloo"`, `"Atorva"`). Both Python (`data/`, `agent/`) and TypeScript (`web/`) implement the exact same 64-dim MD5 character-trigram L2-normalised vector function, stored on `(:Brand {vec})` and indexed by `brand_vec` (`cosine`). Relate runs the vector `SEARCH` directly inside Cypher and immediately joins `(b)-[:CONTAINS]->(i:Ingredient)`.

### 4. "Rules Decide, AI Explains" (Relate MCP + `agent/ask.py`)
- **Relate MCP server (`agent/mcp.json`):** Exposes `data/medclash.rl` to any MCP client via `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe`. Verified end-to-end by `agent/mcp_smoke.py` (`agent/mcp_smoke.out.txt`).
- **Caregiver Assistant (`agent/ask.py`):** Never generates free-form Cypher. Every answer executes only the named queries in `queries/`, quotes the exact Relate path(s) and `source` citations, suggests `NOT EXISTS`-verified alternatives, refuses to hallucinate when no path exists (`"I found no path for that in my data"`), never calls anything `"safe"`, and appends the medical disclaimer.
- **Offline by default:** Runs with zero API keys via deterministic intent parsing + templates (`--offline`). Optional `--gemini` mode uses free-tier Gemini (`GEMINI_API_KEY`) strictly to phrase the already-verified tool results.
