# MedClash: Devpost Submission

## Tagline
One graph for any family's medicine cabinet. Built on Relate.

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

---

## Inspiration

Treat a fever with **Tylenol Extra Strength** and a cold with **NyQuil Severe Cold & Flu** and you have taken acetaminophen twice. The warning is in the small print, and it only helps if you know both products contain it. This is a global problem, and in the US it is measured: CDC researchers estimated [78,414 emergency-department visits a year](https://pubmed.ncbi.nlm.nih.gov/21565648/) for non-abuse-related overdoses of acetaminophen-containing products (Budnitz et al., *Am J Prev Med* 2011; NEISS 2006-07; most were self-harm; about 17%, roughly 13,000 a year, were medicine-taking mistakes), and the [FDA's consumer guidance](https://www.fda.gov/drugs/safe-use-over-counter-pain-relievers-and-fever-reducers/acetaminophen) says not to use more than one acetaminophen-containing product at a time.

India is the hardest, deepest case. One ingredient is sold under many brand names: in our data **77 of 1,026 Indian brands** contain Paracetamol, so **Dolo 650** (4x daily) and **Sinarest** (3x daily) reach **4,100 mg/day**, above the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information). A meta-analysis of studies of Indian adults aged 60+, many of them hospital patients, found [49% polypharmacy, 31% hyperpolypharmacy and 28% potentially inappropriate medication use](https://pmc.ncbi.nlm.nih.gov/articles/PMC8173298/); [53.57% self-medicate](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579319/); and CDSCO has repeatedly banned irrational fixed-dose combinations ([344 in 2016, 328 in 2018, 156 more in August 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11970505/)).

Flat pairwise tables miss brand aliases, multi-ingredient combinations and liver-enzyme pathways. A property graph (`Brand -> Ingredient -> Enzyme / DrugClass / Food`) matches the real pharmacology, so one design serves any country: only the brand layer changes.

---

## What it does

MedClash turns a family's medicine box into a property graph on **Relate by Neo4j**, with one **country switch (India / United States)**, one shared set of **12 parameterised Cypher queries**, and three surfaces:

1. **Browser app (the graph runs with no backend; `@relate/relate-wasm` + OPFS).** Search brands with typo tolerance (`Bruffen`, `Doloo`) or scan strips offline (Tesseract.js OCR). Clashes appear as interactive paths with **hop-by-hop path playback**: duplicate ingredient (with daily mg sum), same class, CYP450 enzyme clashes (drugs and foods), direct interactions, `blocked_escape`, and `SPACE_APART` dose spacing plus a daily timetable. **Show Cypher**, **Why a graph?** (flat table vs graph on the same cabinet), a read-only **Cypher Playground**, **Apply swap** on `NOT EXISTS`-verified alternatives, English / Hindi / Telugu, and a Doctor Visit Sheet (print or WhatsApp text).
2. **Grounded caregiver assistant (`agent/ask.py`) + Relate MCP.** Runs offline by default; calls only named queries, refuses to guess on unknown brands, quotes the exact path and source, and records household updates (`"Mom started Crocin Cold & Flu"`) as ACID `TAKES` edges.
3. **Python CLI and Neo4j bridge.** `python -m medclash [--country us] household Mom`, `spacing`, `timetable`, `--toon` output, `relate serve` over HTTP/Bolt/MCP, and push/pull to Neo4j (`docs/NEO4J.md`).

Data (current build): **India** 1,233 nodes / 1,861 relationships (1,026 brands); **United States** 848 nodes / 1,203 relationships (641 brands); both share 113 ingredients, 6 enzymes, 7 foods, 55 drug classes and 23 conditions.

---

## How we built it with Relate

Built with **Google Antigravity** on Relate 1.6.0.

| Relate capability | Where |
|---|---|
| Embedded single-file `.rl` store (knowledge + household memory) | `data/medclash.rl`, `data/medclash-us.rl`, `data/build.py` |
| `@relate/relate-wasm` + OPFS Web Worker | `web/src/db.ts`, `web/src/opfsSync.ts`, `web/src/relateOpfs.worker.ts` |
| Cypher 25 / GQL, 12 shared queries | `queries/*.cypher` |
| `CREATE GRAPH TYPE` schema (65 + 4 unique = 69 constraints) | `data/build.py` |
| `db.classify` read-only guard (Playground) | `web/src/db.ts`, `web/tests/playground.test.ts` |
| `NOT EXISTS` zero-clash swaps | `queries/safer_swap.cypher` |
| Fulltext (`brand_ft`) + vector (`brand_vec`, 64-dim cosine) search | `queries/find_brand_hybrid.cypher`, `data/medclash/trigram.py`, `web/src/trigram.ts` |
| ACID WAL transactions, concurrent writers | `agent/tools.py`, `scripts/family_sync.py` |
| MCP (`relate serve --mcp stdio --read-only --safe`) + transcript | `agent/mcp/`, `agent/mcp_smoke.py` |
| TOON output (45.9%-59.7% fewer tokens than JSON) + `relate skill install` | `agent/toon.py`, `agent/TOON_BENCHMARK.md`, `agent/SKILL_DISCOVERY.md` |
| Neo4j Bolt push/pull bridge (live push not run: Docker unavailable on the build host, `--dry-run` verified) | `scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py` |

Full feature-by-feature proof with commands: `docs/RELATE.md`.

---

## Challenges we ran into

- **Cypher relationship isomorphism blocked same-class swaps:** one `MATCH` over `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` silently dropped valid swaps; splitting it into two `MATCH` clauses fixed CLI, agent and browser.
- **Clinical guardrails:** low-dose aspirin is an NSAID, so `Antiplatelet` / `Heart Protection` are separate classes; swaps never suggest a class-mate of the culprit, opioids or withdrawn drugs.
- **Data hygiene at scale:** parsing 253,973 rows of an open Indian medicine dataset with dose-sanity validation rejected 215 dose-typo rows and 66,000+ unmapped rows (`data/DECISIONS.md`, `data/AUDIT.md`).
- **Python / TypeScript vector parity:** bit-identical 64-dim trigram embeddings and a 10-cabinet WASM-vs-`.rl` parity test.
- **Honest evaluation:** our first held-out set became a development set the moment we fixed its gaps, so we wrote a second one blind.

---

## Accomplishments we're proud of

- **We tested against plain Gemini and published a result that did not flatter us:** on the blind set the AI alone scored 36/40, our graph 26/40, both together 37/40 (`eval/LLM-BASELINE.md`).
- **Our own 40 cases:** 40/40 for the graph (34/34 clashes, 0 false alarms) vs 9/40 for a flat pairwise table. These cases were also used while building the rules (`eval/RESULTS.md`).
- **Blind held-out v2: 26/40 (65%), 0/6 false alarms**, flat table 13/40. It scored 20/40 on its first run; the gain came from general brand coverage and a data audit, not from the cases (`eval/HELDOUT-V2.md`). Held-out v1 (30 cases) is now a development set (30/30 after data fixes) and we do not present it as generalisation.
- **148 Python tests (124 + 24) and 176 web tests** run offline; 0 serious/critical axe issues in the browser a11y suite.
- One graph, two countries, three surfaces.

---

## What we learned

- A shared knowledge layer plus a thin per-country brand layer is what makes "any country" cheap: the US pack reused every query unchanged.
- Engine-native guards (`db.classify`, `CREATE GRAPH TYPE`) beat regexes and hand-written validation.
- Reporting a modest blind score (26/40) is more useful than a tuned 100%; the misses are brands missing from the data, not rule failures.

---

## What's next

- More countries as brand packs (UK, Brazil, Nigeria) on the same knowledge layer, and more brand coverage in both existing packs.
- Pediatric syrups, eye/ear drops, and more CDSCO combination strips.
- Voice input in Hindi, Telugu, Tamil and Marathi; one-click `.rl` household snapshot export for family doctors.

---

## Built with
`relate` · `neo4j` · `cypher` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity`
