# How MedClash Uses Relate (Feature-by-Feature Proof)

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

MedClash is built around one portable Relate v1.6.0 graph file (`data/medclash.rl`, 1.04 MB, 921 nodes, 1,252 relationships, 6 indexes, 4 uniqueness constraints) and one shared Cypher 25 query set (`queries/*.cypher`) powering **three front-ends** — a Python CLI, an AI caregiver assistant over Relate MCP, and a zero-backend `@relate/relate-wasm` browser app — with zero paid APIs and zero required keys.

---

## Relate Feature → Where in MedClash → Command to See It

| Relate Feature | Where in MedClash | Command to See It (Verified Live) |
|---|---|---|
| **Single-file `.rl` store (Parquet + WAL)** | `data/medclash.rl` (knowledge graph + household `Person -[:TAKES]-> Brand` memory in one committed file) | `relate info --database ./data/medclash.rl` |
| **Multi-hop Cypher 25 traversals (2–4 hops + `all(EXISTS)` )** | `queries/duplicate_ingredient.cypher`, `same_class.cypher`, `enzyme_clash.cypher`, `direct_interaction.cypher`, `blocked_escape.cypher` | `python -m medclash check "Dolo 650" "Sinarest" --food grapefruit` |
| **`NOT EXISTS` negative pattern filtering** | `queries/safer_swap.cypher` (proves zero clash paths to the rest of the cabinet + foods before suggesting an alternative) | `python agent/ask.py --explain "Can Grandpa take Brufen for knee pain?"` |
| **Hybrid `VECTOR INDEX` (`brand_vec`) + `FULLTEXT INDEX` (`brand_ft`)** | `data/build.py` (64-dim char-trigram FLOAT32 cosine index + full-text index), `queries/find_brand.cypher`, `queries/find_brand_hybrid.cypher`, `agent/tools.py` | `python agent/ask.py "Can Grandpa take Bruffen for knee pain?"` |
| **Uniqueness constraints (4 active)** | `Brand(key)`, `Ingredient(key)`, `Enzyme(name)`, `Person(name)` enforced in `data/build.py` and inspected via `relate info` | `relate info --database ./data/medclash.rl` |
| **Built-in MCP server (`relate serve --mcp stdio --read-only --safe`)** | `agent/mcp/antigravity.mcp.json`, `agent/mcp/vscode.mcp.json`, `agent/mcp/cursor.mcp.json`, `agent/mcp_smoke.py`, `agent/mcp/TRANSCRIPT.md` | `python agent/mcp/run_transcript.py` (or `python agent/mcp_smoke.py`) |
| **Embedded Agent Skill (`relate skill install`)** | Auto-installs Relate's `SKILL.md` + 17 reference docs into Google Antigravity (`relate skill check` drift detection); autonomous discovery trace in `agent/SKILL_DISCOVERY.md` | `relate skill install && relate skill list && relate skill check` |
| **TOON (`--toon`) compact LLM output** | Native `relate query --toon` + `agent/toon.py` used by `agent/ask.py --toon` and `--gemini` (`--context-format toon`, default); benchmarked in `agent/TOON_BENCHMARK.md` | `python agent/ask.py --toon "Can Grandpa take Brufen for knee pain?"` & `python scripts/benchmark_toon.py` |
| **ACID WAL transactions & writer-lease concurrency** | `scripts/family_sync.py` (two caregivers update the same `.rl` concurrently without clobbering + atomic rollback isolation), `agent/ask.py` (`"Mom started ..."`), `agent/tests/test_family_sync.py` | `python scripts/family_sync.py` & `pytest agent/tests/ -v` |
| **In-browser WASM (`@relate/relate-wasm`)** | `web/src/db.ts`, `web/src/relateEngine.worker.ts` executing the exact same `queries/*.cypher` client-side with zero backend | `cd web && npm run dev` (or open the live static app) |
| **Neo4j / Aura Free bidirectional bridge (Push & Pull)** | `scripts/push_to_neo4j.py` (Relate → Neo4j over Bolt), `scripts/pull_from_neo4j.py` (Neo4j → Relate `.rl` subgraph), plus native `relate push` / `relate pull` documented in `docs/NEO4J.md` | `python scripts/push_to_neo4j.py --dry-run` & `python scripts/pull_from_neo4j.py --person Grandpa --simulate-from data/medclash.rl --out /tmp/grandpa.rl` |
| **Agent guardrails (`--read-only --safe`)** | Enforced on all read-only CLI and MCP invocations (`agent/mcp/*.json`, `agent/mcp_smoke.py`) to block unbounded scans and accidental writes | `relate query --database ./data/medclash.rl --read-only --safe --toon "MATCH (p:Person) RETURN p.name, p.age LIMIT 10"` |

---

## Verified Highlights

### 1. Live Relate MCP Session (`agent/mcp/TRANSCRIPT.md`)
Spawning `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe` exposes `get_schema` and `read_cypher` with zero custom server code. In `agent/mcp/TRANSCRIPT.md`, an agent with zero prior schema knowledge calls:
1. `get_schema(sample_size=100)` → discovers all 7 labels (`Brand (800)`, `Ingredient (68)`, `DrugClass (27)`, `Condition (13)`, `Enzyme (6)`, `Food (4)`, `Person (3)`) and 8 relationship types.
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
No local or Aura Neo4j instance was running in this environment (`localhost:7687` closed, `NEO4J_URI` unset), so live Bolt push was kept in `--dry-run` mode:
- **Relate → Neo4j (`scripts/push_to_neo4j.py --dry-run`):** verified extraction of all **921 nodes** and **1,252 relationships** ready for batched `UNWIND MERGE` over Bolt (or native `relate push --to .env --database ./data/medclash.rl --dry-run`).
- **Neo4j → Relate (`scripts/pull_from_neo4j.py`):** pulls a scoped patient/household subgraph over Bolt (or native `relate pull --from .env --query ... --database ./pulled.rl`) and materializes a standalone `.rl` file with uniqueness constraints and the 64-dim `brand_vec` vector index. Verified offline round-trip (`--person Grandpa --simulate-from data/medclash.rl`) produced a 57 KB standalone `.rl` store (22 nodes, 25 relationships).

---

*Built with Google Antigravity.*
