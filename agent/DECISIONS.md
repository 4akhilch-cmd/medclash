# AG-C Architectural & Implementation Decisions

## 1. Relate MCP Server Configuration (`agent/mcp.json`)
- **Command:** `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe`
- **Why:** Verified directly against `relate v1.6.0` (`relate serve --help`). The `--mcp stdio` flag serves newline-delimited JSON-RPC over stdin/stdout with no auth challenge, making it plug-and-play for any standard MCP client. `--read-only` prevents accidental schema/data mutation when browsing, and `--safe` blocks agent-typical dangerous Cypher patterns. For clients that want to persist `(:Person)-[:TAKES]->(:Brand)` household memory via MCP, remove `--read-only`.
- **Streamable HTTP alternative:** `relate serve --database ./data/medclash.rl --mcp 7475 --read-only --safe` serves MCP over HTTP on `127.0.0.1:7475`.

## 2. Fixture Database & Shared Queries Fallback (`agent/fixture/`)
- Because AG-A builds `data/medclash.rl` and `queries/*.cypher` in parallel, `agent/fixture/build_fixture.py` builds a small, SPEC-compliant `agent/fixture/medclash.rl` containing the exact demo household (Grandpa, Mom, Dad), all 4 clash types, foods (grapefruit, alcohol), enzymes, drug classes, conditions, and 64-dim char-trigram hash vectors (`brand_vec` index).
- `agent/ask.py` automatically prefers `data/medclash.rl` and `queries/*.cypher` when present, and falls back to `agent/fixture/medclash.rl` and `agent/fixture/queries/*.cypher` (or `--db` / `--queries-dir` CLI overrides) so tests and demos work identically before and after AG-A lands.

## 3. Strict "Rules Decide, Agent Explains" Grounding
- `agent/ask.py` NEVER generates or executes free-form Cypher. Every tool call executes one of the 7 named `.cypher` queries (plus a single parameterized transactional `MERGE` query for the `remember` command).
- Every claim in the answer includes the exact graph path (e.g. `Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Aspirin <-[CONTAINS]- Ecosprin 75`) and edge `source` citations returned by Relate.
- If no clash path is found, the answer explicitly states: `"No clash found in our data"` (never `"safe"`).
- Every response ends with the mandatory disclaimer: `"Information only, not medical advice. Check with your doctor or pharmacist."`

## 4. Offline-First & Optional Free Gemini Mode
- Default mode is `--offline`: deterministic intent extraction + brand/person/food resolution via Relate's `find_brand` vector search + named Cypher queries + structured plain-English templates. Zero API keys, zero network calls.
- Optional `--gemini` mode uses `google-genai` (`GEMINI_API_KEY` from environment) with function calling restricted strictly to the named query tools, and instructs the model to quote only tool-returned paths and sources, with automatic fallback to the offline formatter if the API call fails or no key is set.
