# MedClash — Devpost Submission

## Tagline
Spot hidden Indian medicine clashes as Relate graph paths

*(57 characters)*

---

## Inspiration

In millions of Indian homes, one family member quietly manages a plastic box of five or more daily medicines for elderly parents — blood pressure tablets, a low-dose aspirin strip, a cholesterol pill, an acidity capsule, plus whatever over-the-counter cold or fever tablet is on the shelf.

The hidden problem is how Indian brand names mask active ingredients. **Dolo 650**, **Crocin Cold & Flu**, and **Sinarest** sit in the same cupboard under completely different names, yet all three contain **Paracetamol**. Taking Dolo 650 four times a day alongside Sinarest three times a day pushes daily intake to **4,100 mg/day** — past the 4,000 mg/day FDA adult limit — without anyone realizing they are doubling the same drug.

Western interaction checkers do not recognize Indian brand names, flat pairwise drug tables miss brand-to-ingredient overlaps and enzyme pathways, and general chatbots frequently guess medical answers without showing where a claim came from. We wanted a tool a caregiver can open offline, type or scan the brand names printed on their family's strips, and *see* every clash as a verifiable graph path backed by a primary source.

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

---

## What it does

MedClash turns a family's medicine cupboard into a connected property graph powered by **Relate by Neo4j**. One single-file database (`data/medclash.rl`) and one shared set of parameterised Cypher queries power three offline-first front-ends with zero paid APIs and zero required API keys:

1. **Browser app (`@relate/relate-wasm`):** Runs Relate directly inside the browser with no backend. Caregivers can:
   - Search Indian brands with typo tolerance (e.g., `Bruffen`, `Doloo`) via a 64-dim character-trigram vector index (`brand_vec`), or **scan a medicine strip** using offline Tesseract.js OCR.
   - Toggle foods and lifestyle modifiers (`Grapefruit juice`, `Alcohol`, `St John's wort`, `Tobacco smoke`) and switch between demo household members (**Mom**, **Grandpa**, **Dad**) or a custom cabinet.
   - Inspect every clash as a directed **Cytoscape.js graph path** (duplicate ingredient with daily mg sum, same drug class, CYP450 enzyme substrate/inhibitor/inducer, direct interaction, and blocked-escape pathways), click **Show Cypher** to inspect the exact query Relate ran, and follow the FDA or DailyMed citation link.
   - Click **Apply swap** on `NOT EXISTS`-verified alternatives with no clash found in our data and watch the clash count drop live.
   - Switch instantly between **English**, **हिन्दी (Hindi)**, and **తెలుగు (Telugu)**, and generate a one-page printable **Doctor visit sheet** (or copy it straight to WhatsApp).
2. **Caregiver AI assistant (`agent/ask.py`) + Relate MCP (`agent/mcp.json`):** Runs offline by default (with free-tier Gemini as an optional phrasing layer via `--gemini`). The assistant never generates free-form Cypher — it calls only the named queries in `queries/`, quotes exact graph paths and source links, refuses to guess when no path exists, and records household updates (`"Mom started Crocin Cold & Flu"`) as persistent `(:Person)-[:TAKES]->(:Brand)` edges inside Relate ACID transactions.
3. **Python CLI (`python -m medclash`) & Relate multi-surface serving:** Inspect household cabinets from the terminal, query in compact `--toon` format, or serve `data/medclash.rl` simultaneously over HTTP Query API v2, Bolt, and MCP (`relate serve`).

---

## How we built it

We built MedClash with **Google Antigravity** and **Relate by Neo4j** around a single portable graph schema:

- **Single-file Relate store (`data/medclash.rl`):** Built deterministically from curated, source-cited CSVs via `python data/build.py`. It holds **921 nodes** (`800` verified Indian Brands, `68` active Ingredients, `6` CYP Enzymes, `4` Foods/modifiers, `27` DrugClasses, `13` Conditions, `3` household Persons) and **1,245 relationships** (`1,038` `CONTAINS`, `48` `METABOLIZED_BY`, `15` `INHIBITS`, `6` `INDUCES`, `65` `IN_CLASS`, `27` `USED_FOR`, `35` `INTERACTS_WITH`, `11` `TAKES`).
- **Shared Cypher query set (`queries/*.cypher`):** 9 parameterised Cypher 25 queries shared across the Python CLI, the caregiver agent (`--explain` prints exact queries and millisecond timings), and the browser WASM export (`data/export/medclash.cypher`). They use multi-hop traversals, `NOT EXISTS` negative pattern filtering for zero-clash swaps, `all()` multi-enzyme blocked-escape detection, and hybrid `FULLTEXT INDEX` (`brand_ft`) + `VECTOR INDEX` (`brand_vec`, 64-dim cosine char-trigram embeddings implemented identically in Python and TypeScript).
- **Relate WASM + MCP + optional Neo4j Bolt bridge:** `@relate/relate-wasm` executes the exact same queries client-side in the React/Vite/TypeScript web app with OPFS persistence, `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe` exposes the store to MCP clients, and `scripts/push_to_neo4j.py` + `docs/NEO4J.md` bridge to Neo4j Aura Free / local over Bolt when a clinic wants a shared dashboard.

---

## Challenges we ran into

- **Cypher relationship isomorphism blocking same-class swaps:** Our initial `safer_swap.cypher` traversed `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` in a single `MATCH` clause. Because Cypher forbids reusing the same relationship within one `MATCH`, it silently blocked valid same-class swaps like `Atorva 10 -> Rosuvas 10`. Splitting it into two `MATCH` clauses fixed same-class swaps across both the browser and the agent.
- **Clinical nuance in swap suggestions:** Chemically, low-dose aspirin (`Ecosprin 75`) is an NSAID, so a naive `DrugClass -> Condition` traversal suggested swapping a cardiac blood thinner for paracetamol or suggesting `Ecosprin 75` for fever. Modeling `Antiplatelet` / `Heart Protection` separately fixed both directions and is locked down with regression tests.
- **Strict citation auditing:** We audited every enzyme row, interaction edge, and `max_daily_mg` value against FDA CYP tables, openFDA/DailyMed labels, and EMA/EMC references — correcting strengths, replacing generic homepage links with drug-specific URLs, and deleting any edge we could not verify.
- **Python / TypeScript vector parity:** Keeping fuzzy brand search identical between the Python CLI/agent and browser WASM required matching character-trigram padding, MD5 hashing, and L2 normalisation bit-for-bit against a shared `queries/trigram_examples.json` fixture.

---

## Accomplishments that we're proud of

- **Measurable advantage over flat pairwise checkers:** Across our 3 demo household cabinets in `data/medclash.rl`, a flat pairwise generic-interaction table finds only **4** of **8** clashes (missing **50%** — and missing **64%** when food interactions like grapefruit juice are included), because flat tables miss brand-to-ingredient doubling, daily mg sums, class overlap, and CYP enzyme paths.
- **Verified parity & test coverage:** **31 Python `pytest` tests** (`tests/` + `agent/tests/`) and **15 TypeScript Vitest tests** (`web/tests/`) pass offline — covering all 5 clash rules, hallucination refusal, transactional household memory, `--explain` query timings, offline OCR on sample strips, EN/HI/TE language completeness, and 10-cabinet browser-WASM vs. `.rl` parity.
- **Zero-key, zero-backend reliability:** Every feature — browser WASM graph queries, strip OCR, Hindi/Telugu UI, CLI, caregiver assistant, and Relate MCP — works 100% offline from a clean clone.

---

## What we learned

- Putting both curated domain knowledge (`Brand -> Ingredient -> Enzyme`) and personal state (`Person -[:TAKES]-> Brand`) inside **one single-file `.rl` graph** keeps the architecture simple: one file to inspect, test, ship to MCP, and export to WASM.
- Cypher's `NOT EXISTS` turns an interaction warning from a scary red banner into a practical next step for a caregiver: *"here is what has no clash found in our data to ask your doctor about."*
- Constraining an AI assistant to **named, parameterised Cypher queries** — and requiring every claim to cite a returned graph path and source — makes medical information assistants predictable, auditable, and honest when data is missing.

---

## What's next

- Expanding brand coverage across more CDSCO-listed Indian combination strips, syrups, and pediatric formulations.
- Adding voice input in Hindi, Telugu, Tamil, and Marathi for elderly family members.
- Supporting portable `.rl` household export/import directly from the browser so families can sync their cabinet across devices or share a snapshot with their pharmacist.

---

## Built with

`relate` · `neo4j` · `cypher` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity`
