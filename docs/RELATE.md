# How MedClash Uses Relate (Feature-by-Feature Proof)

> **Newer and harder test (25 Dec 2026):** on 10 full shelves holding 39 known clashes, three runs: the app's AI 27-30, the graph alone 30, together 36-37. See the README and `python eval/cabinet_check.py`.

**One graph for any family's medicine cabinet.** The same Relate features power a US pack (`data/medclash-us.rl`: 1,456 nodes, 3,140 relationships; Tylenol + NyQuil duplicate acetaminophen) and the India pack below (the hardest case: one ingredient, hundreds of brands; Dolo 650 + Sinarest). Counts in the rest of this file are for the India pack; both packs share the same schema, indexes and 14 named queries.

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

MedClash is built around one portable Relate v1.6.0 graph file (`data/medclash.rl`, 2.4 MB, 1,680 nodes, 3,512 relationships, 6 named indexes (4 uniqueness-backed, 1 `FULLTEXT`, 1 `VECTOR`) plus 2 token lookup indexes; 69 constraints (4 uniqueness + 65 from `CREATE GRAPH TYPE`)) and one shared Cypher 25 query set (`queries/*.cypher`, **14 named queries**) powering **three front-ends** — a Python CLI, a caregiver assistant over Relate MCP, and a browser app using `@relate/relate-wasm` (with an optional Google Gemini AI second opinion reconciled against the graph) — with no paid APIs and no required keys.

---

## Relate Feature → Where in MedClash → Command to See It

| Relate Feature | Where in MedClash | Command to See It (Verified Live) |
|---|---|---|
| **Single-file `.rl` store (Parquet + WAL)** | `data/medclash.rl` (knowledge graph + household `Person -[:TAKES]-> Brand` memory in one committed file: 1,680 nodes, 3,512 rels) | `relate info --database ./data/medclash.rl` |
| **Multi-hop Cypher 25 traversals (2–4 hops + `all(EXISTS)` )** | `queries/duplicate_ingredient.cypher`, `same_class.cypher`, `enzyme_clash.cypher`, `direct_interaction.cypher`, `blocked_escape.cypher`, `food_interaction.cypher` | `python -m medclash check "Dolo 650" "Sinarest" --food grapefruit` |
| **Dose spacing & graph-generated pill timetable (`SPACE_APART`)** | `queries/spacing.cypher`, `queries/timetable.cypher` (models 25 `SPACE_APART` edges across drugs & diet items: chai/coffee, milk/curd/dairy, calcium supplements, palak/leafy greens) | `python -m medclash spacing "Thyronorm 50" "Pan 40" --food dairy --food caffeine` & `python -m medclash timetable Grandpa` |
| **`NOT EXISTS` negative pattern filtering** | `queries/safer_swap.cypher`, `queries/high_risk_cabinet.cypher` (proves zero clash paths in our data before suggesting an alternative; refuses swaps on high-risk cabinets) | `python agent/ask.py --explain "Can Grandpa take Brufen for knee pain?"` |
| **`CREATE GRAPH TYPE` schema + `db.classify` read-only guard** | `data/build.py` (`medclash_schema`, 65 constraints) and `web/src/db.ts` (`classify()` rejects any non-read query before the Cypher Playground runs it; GQL `INSERT`, `MERGE`, `SET`, `DELETE` blocked, tested in `web/tests/playground.test.ts`) | `relate info --database ./data/medclash.rl` & `cd web && npx vitest run tests/playground.test.ts` |
| **Hybrid `VECTOR INDEX` (`brand_vec`) + `FULLTEXT INDEX` (`brand_ft`)** | `data/build.py` (64-dim char-trigram FLOAT32 cosine index + full-text index), `queries/find_brand.cypher`, `queries/find_brand_hybrid.cypher`, `agent/tools.py` | `python agent/ask.py "Can Grandpa take Bruffen for knee pain?"` |
| **Uniqueness constraints (4 active, plus 65 `CREATE GRAPH TYPE` schema constraints)** | `Brand(key)`, `Ingredient(key)`, `Enzyme(name)`, `Person(name)` enforced in `data/build.py` and inspected via `relate info` | `relate info --database ./data/medclash.rl` |
| **Built-in MCP server (`relate serve --mcp stdio --read-only --safe`)** | `agent/mcp/antigravity.mcp.json`, `agent/mcp/vscode.mcp.json`, `agent/mcp/cursor.mcp.json`, `agent/mcp_smoke.py`, `agent/mcp/TRANSCRIPT.md` | `python agent/mcp/run_transcript.py` (or `python agent/mcp_smoke.py`) |
| **Embedded Agent Skill (`relate skill install`)** | Auto-installs Relate's `SKILL.md` + 17 reference docs into Google Antigravity (`relate skill check` drift detection); autonomous discovery trace in `agent/SKILL_DISCOVERY.md` | `relate skill install && relate skill list && relate skill check` |
| **TOON (`--toon`) compact LLM output** | Native `relate query --toon` + `agent/toon.py` used by `agent/ask.py --toon` and `--gemini` (`--context-format toon`, default); benchmarked in `agent/TOON_BENCHMARK.md` | `python agent/ask.py --toon "Can Grandpa take Brufen for knee pain?"` & `python scripts/benchmark_toon.py` |
| **ACID WAL transactions & writer-lease concurrency** | `scripts/family_sync.py` (two caregivers update the same `.rl` concurrently without clobbering + atomic rollback isolation), `agent/ask.py` (`"Mom started ..."`), `agent/tests/test_family_sync.py` | `python scripts/family_sync.py` & `pytest agent/tests/ -v` |
| **In-browser WASM (`@relate/relate-wasm`)** | `web/src/db.ts`, `web/src/relateEngine.worker.ts` executing the shared `queries/*.cypher` client-side with no graph backend | `cd web && npm run dev` (or open the live app) |
| **Neo4j / Aura Free bidirectional bridge (Push & Pull)** | `scripts/push_to_neo4j.py` (Relate → Neo4j over Bolt, all 1,680 nodes & 3,512 rels including `Food -[:INTERACTS_WITH]-> Ingredient` and `SPACE_APART`), `scripts/pull_from_neo4j.py` (Neo4j → Relate `.rl` subgraph), plus live Neo4j 5 parity check in `docs/NEO4J-LIVE.md` | `python scripts/push_to_neo4j.py --dry-run` & `python scripts/pull_from_neo4j.py --person Grandpa --simulate-from data/medclash.rl --out /tmp/grandpa.rl` |
| **Benchmarks (blind set + AI baseline + dev ablation)** | Blind held-out v2 (`eval/heldout_v2.jsonl`, 40 cases): Gemini alone **36/40**, MedClash graph alone **26/40**, AI + graph **37/40**, **0/6** false alarms (`eval/LLM-BASELINE.md`, `eval/HELDOUT-V2.md`). Own 40-case dev set (`eval/RESULTS.md`): 40/40 vs 9/40 flat table (used while building rules, not independent). | `python eval/benchmark.py` (and the blind-set command in `README.md`) |
| **Persistent `(:CheckRun)` provenance & audit query** | `agent/tools.py` (`log_check_run`, `audit_check_runs`), `agent/ask.py` (`--log`, `--audit`), `agent/tests/test_checkrun.py` | `python agent/ask.py --log "Can Grandpa take Brufen?" && python agent/ask.py --audit` |
| **Obsidian Markdown vault export (`[[wikilinks]]`)** | `scripts/export_vault.py` (32-note curated household vault + `--native` `relate clone --to-snapshot-format markdown` full-graph vault) | `python scripts/export_vault.py --out /tmp/family-vault` & `python scripts/export_vault.py --native --out /tmp/relate-vault` |
| **Agent briefing (`relate agent-context`) & guardrails (`--read-only --safe`)** | Compact agent command/exit-code reference + read-only bounded query enforcement (`agent/mcp/*.json`, `agent/mcp_smoke.py`) | `relate agent-context` & `relate query --database ./data/medclash.rl --read-only --safe --toon "MATCH (p:Person) RETURN p.name, p.age LIMIT 10"` |

---


## Feature table (moved from the README)
| Relate feature | Where in this repo |
|---|---|
| Embedded single-file `.rl` store (knowledge + household memory) | [`data/medclash.rl`](data/medclash.rl) (India), [`data/medclash-us.rl`](data/medclash-us.rl) (US), built by [`data/build.py`](data/build.py) |
| `@relate/relate-wasm` + OPFS in the browser (the graph runs on your device with no graph backend) | [`web/src/db.ts`](web/src/db.ts), [`web/src/opfsSync.ts`](web/src/opfsSync.ts), [`web/src/relateOpfs.worker.ts`](web/src/relateOpfs.worker.ts) |
| Cypher 25 / GQL, 17 shared named queries | [`queries/*.cypher`](queries/) (GQL `INSERT` blocking tested in [`web/tests/playground.test.ts`](web/tests/playground.test.ts)) |
| `CREATE GRAPH TYPE` schema (65 schema + 4 unique = 69 constraints) | [`data/build.py`](data/build.py) (`medclash_schema`) |
| `db.classify` read-only guard for the Cypher Playground | [`web/src/db.ts`](web/src/db.ts) |
| `NOT EXISTS` swap suggestions (never called "safe") | [`queries/safer_swap.cypher`](queries/safer_swap.cypher) |
| Fulltext + vector brand search (`brand_ft`, `brand_vec`) | [`queries/find_brand_hybrid.cypher`](queries/find_brand_hybrid.cypher), [`queries/find_brand.cypher`](queries/find_brand.cypher) |
| TOON compact output (45.9%-59.7% fewer tokens) | [`agent/toon.py`](agent/toon.py), [`agent/TOON_BENCHMARK.md`](agent/TOON_BENCHMARK.md) |
| MCP via `relate serve --mcp stdio --read-only --safe` | [`agent/mcp.json`](agent/mcp.json), [`agent/mcp/`](agent/mcp/), [`agent/mcp/TRANSCRIPT.md`](agent/mcp/TRANSCRIPT.md) |
| `relate skill install` | [`agent/SKILL_DISCOVERY.md`](agent/SKILL_DISCOVERY.md) |
| Cypher vs SQL on the same data: identical answers on 200 cabinets, half the query length, zero joins (SQLite is faster on raw latency; numbers published) | [`docs/GRAPH-VS-SQL.md`](docs/GRAPH-VS-SQL.md), [`scripts/graph_vs_sql.py`](scripts/graph_vs_sql.py) |
| Same graph and `.cypher` files verified on a live Neo4j 5 server (10 Dec 2026 Bolt push) | [`docs/NEO4J-LIVE.md`](docs/NEO4J-LIVE.md), [`scripts/push_to_neo4j.py`](scripts/push_to_neo4j.py) |

Every row, with the command to see it live: [`docs/RELATE.md`](docs/RELATE.md).

## Verified Highlights

### 1. Live Relate MCP Session (`agent/mcp/TRANSCRIPT.md`)
Spawning `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe` exposes `get_schema` and `read_cypher` with zero custom server code. In `agent/mcp/TRANSCRIPT.md`, an agent with zero prior schema knowledge calls:
1. `get_schema(sample_size=100)` → discovers all 7 labels (`Brand (1,056)`, `Ingredient (113)`, `DrugClass (55)`, `Condition (23)`, `Enzyme (6)`, `Food (7)`, `Person (3)`) and all 9 relationship types (`CONTAINS`, `IN_CLASS`, `USED_FOR`, `METABOLIZED_BY`, `INHIBITS`, `INDUCES`, `INTERACTS_WITH`, `SPACE_APART`, `TAKES`).
2. `read_cypher` → reads Grandpa's 5-medicine cabinet, resolves `Brufen 400`, detects 2 same-class NSAID paths + 3 direct interaction paths (including Aspirin antiplatelet interference and the NSAID + ARB + diuretic triple whammy), and runs a `NOT EXISTS` query returning `Calpol 500`, `Crocin Advance`, and `Dolo 650`.

### 2. Autonomous Discovery via `relate skill install` (`agent/SKILL_DISCOVERY.md`)
Running `relate skill install` on this machine auto-detected Google Antigravity and installed Relate's embedded `SKILL.md` (18.5 KB) + 17 reference docs, verified clean by `relate skill check`. Using only the skill's workflow (`relate info` + 3 `--read-only --safe --toon` queries, <20 ms total), an agent discovered Mom's hidden double-Paracetamol clash (`Dolo 650` + `Sinarest` = 1,150 mg combined vs 4,000 mg daily max) autonomously.

### 3. Measured TOON Token Savings (`agent/TOON_BENCHMARK.md`)
Measured live by `python scripts/benchmark_toon.py` against `data/medclash.rl`:
- **Native Relate CLI (`--toon` vs compact `--json`, 5 real queries):** **45.9% fewer tokens** overall (up to **60.8%** on the top 50 Indian brands and **58.4%** on household cabinets).
- **`agent/ask.py` LLM context (`--context-format toon` vs pretty JSON, 4 caregiver questions):** **59.7% fewer tokens** (**54.8%** fewer than compact JSON; up to **83.3%** on Mom's cabinet with 10 swap rows).

### 4. Concurrent Transactional Household Sync (`scripts/family_sync.py`)
Two concurrent family caregivers (`Priya` and `Rohan`, synchronized on a `threading.Barrier(2)`) update the same `.rl` store simultaneously inside explicit ACID WAL transactions (`autocommit=False`, `commit()`, `rollback()`):
- Relate's exclusive writer lease (`OperationalError: storage locked`) blocks silent clobbering; the second caregiver retries cleanly (e.g., 5 lease retries handled in ~325 ms) and commits all 4 updates with **zero lost updates**.
- A third verification transaction writes one valid edge + one invalid brand key and rolls back cleanly, proving **atomic all-or-nothing isolation**.

### 5. Bidirectional Neo4j / Aura Free Bridge
- **Live Neo4j 5 parity check (`docs/NEO4J-LIVE.md`):** verified on 10 Dec 2026 against `neo4j:5-community` (all 1,233 nodes and 1,861 relationships at that snapshot matched, and shared `.cypher` queries returned identical results).
- **Relate → Neo4j (`scripts/push_to_neo4j.py --dry-run`):** works offline to verify extraction of all **1,680 nodes** and **3,512 relationships** (0 dropped edges, including 68 `Food -[:INTERACTS_WITH]-> Ingredient` and 25 `SPACE_APART` edges) ready for batched `UNWIND MERGE` over Bolt (or native `relate push --to .env --database ./data/medclash.rl --dry-run`).
- **Neo4j → Relate (`scripts/pull_from_neo4j.py`):** pulls a scoped patient/household subgraph over Bolt (or native `relate pull --from .env --query ... --database ./pulled.rl`) and materializes a standalone `.rl` file with uniqueness constraints and the 64-dim `brand_vec` vector index. Verified offline round-trip (`--person Grandpa --simulate-from data/medclash.rl`) produced a 57 KB standalone `.rl` store (22 nodes, 25 relationships).

---

*AI coding assistants: Google Antigravity and Claude Code. Built on Relate by Neo4j, with Google Gemini in the app.*
