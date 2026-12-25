# MedClash: Submission Story

> **Newer and harder test (25 Dec 2026):** on 10 full shelves holding 39 known clashes, three runs: the app's AI 27-30, the graph alone 30, together 36-37. See the README and `python eval/cabinet_check.py`.

## Tagline
AI proposes, the graph proves: one graph for any family's medicine cabinet.

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

---

## Inspiration

Treat a fever with **Tylenol Extra Strength** and a cold with **NyQuil Severe Cold & Flu** and you have taken acetaminophen twice. The warning is in the small print, and it only helps if you know both products contain it. This is a global problem, and in the US it is measured: CDC researchers estimated [78,414 emergency-department visits a year](https://pubmed.ncbi.nlm.nih.gov/21565648/) for non-abuse-related overdoses of acetaminophen-containing products (Budnitz et al., *Am J Prev Med* 2011; NEISS 2006-07; most were self-harm; about 17%, roughly 13,000 a year, were medicine-taking mistakes), and the [FDA's consumer guidance](https://www.fda.gov/drugs/safe-use-over-counter-pain-relievers-and-fever-reducers/acetaminophen) says not to use more than one acetaminophen-containing product at a time.

India shows the same problem at a larger scale. One ingredient is sold under many brand names: in our data **77 of 1,056 Indian brands** contain Paracetamol, so **Dolo 650** (4x daily) and **Sinarest** (3x daily) reach **4,100 mg/day**, above the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information). A meta-analysis of studies of Indian adults aged 60+, many of them hospital patients, found [49% polypharmacy, 31% hyperpolypharmacy and 28% potentially inappropriate medication use](https://pmc.ncbi.nlm.nih.gov/articles/PMC8173298/); [53.57% self-medicate](https://pmc.ncbi.nlm.nih.gov/articles/PMC7579319/); and CDSCO has repeatedly banned irrational fixed-dose combinations ([344 in 2016, 328 in 2018, 156 more in August 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11970505/)).

Flat pairwise tables miss brand aliases, multi-ingredient combinations and liver-enzyme pathways. Plain AI answers sound equally confident when right and when wrong. A property graph (`Brand -> Ingredient -> Enzyme / DrugClass / Food`) shows its exact reasoning path, and pairing it with an optional AI second opinion lets **AI propose while the graph proves**.

---

## What it does

MedClash turns a family's medicine box into a property graph on **Relate by Neo4j**, with one **country switch (United States / India)**, one shared set of **17 parameterised Cypher queries**, and three surfaces:

1. **Browser app (medicine checks run on your device via `@relate/relate-wasm` + OPFS).** Search brands with typo tolerance (`Bruffen`, `Doloo`), paste a list, or scan a photo (photos stay on your device with the private read-twice Tesseract.js reader; if you choose AI reading, that photo goes to Google Gemini and MedClash does not store it). Clashes appear as interactive paths with **hop-by-hop path playback**: duplicate ingredient (with daily mg sum), same class, CYP450 enzyme clashes (drugs and foods), direct interactions, `blocked_escape`, and `SPACE_APART` dose spacing plus a daily timetable. Click **Ask AI to check** to have Google Gemini review the same list (sending only medicine and food names) and label every finding *confirmed by both*, *AI only, not verified*, or *graph only*. Also includes **Every pair checked**, **Show Cypher**, **Why a graph?**, a read-only **Cypher Playground**, **Apply swap** on `NOT EXISTS`-verified alternatives (with pharmacist referral on high-risk cabinets), English / Hindi / Telugu, and a Doctor Visit Sheet (print or WhatsApp text).
2. **Grounded caregiver assistant (`agent/ask.py`) + Relate MCP.** Runs locally with zero keys by default; calls only named queries, refuses to guess on unknown brands, quotes the exact path and regulatory source, and records household updates (`"Mom started Crocin Cold & Flu"`) as ACID `TAKES` edges.
3. **Python CLI and Neo4j bridge.** `python -m medclash [--country us] household Mom`, `spacing`, `timetable`, `--toon` output, `relate serve` over HTTP/Bolt/MCP, and push/pull to Neo4j (`docs/NEO4J.md`, `docs/NEO4J-LIVE.md`).

Data (current build): **United States** 1,456 nodes / 3,140 relationships (936 brands); **India** 1,680 nodes / 3,512 relationships (1,056 brands); both share 237 ingredients, 6 enzymes, 12 foods, 224 Indian and 120 US meals, 98 drug classes, 44 conditions, 1,392 `INTERACTS_WITH` edges and 25 `SPACE_APART` edges.

---

## How we built it

First built for the Relate by Neo4j hackathon (first commit 9 Dec 2026) and extended since. AI coding assistants: **Google Antigravity** and **Claude Code**. App technologies: **Relate by Neo4j** (`1.6.0`) and **Google Gemini** (optional AI second opinion and CLI `--gemini` phrasing).

| Relate capability | Where |
|---|---|
| Embedded single-file `.rl` store (knowledge + household memory) | `data/medclash.rl`, `data/medclash-us.rl`, `data/build.py` |
| `@relate/relate-wasm` + OPFS Web Worker | `web/src/db.ts`, `web/src/opfsSync.ts`, `web/src/relateOpfs.worker.ts` |
| Cypher 25 / GQL, 17 shared named queries | `queries/*.cypher` |
| `CREATE GRAPH TYPE` schema (65 + 4 unique = 69 constraints) | `data/build.py` |
| `db.classify` read-only guard (Playground) | `web/src/db.ts`, `web/tests/playground.test.ts` |
| `NOT EXISTS` zero-clash swaps & high-risk cabinet refusal | `queries/safer_swap.cypher`, `queries/high_risk_cabinet.cypher` |
| Fulltext (`brand_ft`) + vector (`brand_vec`, 64-dim cosine) search | `queries/find_brand_hybrid.cypher`, `data/medclash/trigram.py`, `web/src/trigram.ts` |
| ACID WAL transactions, concurrent writers | `agent/tools.py`, `scripts/family_sync.py` |
| MCP (`relate serve --mcp stdio --read-only --safe`) + transcript | `agent/mcp/`, `agent/mcp_smoke.py` |
| TOON output (45.9%-59.7% fewer tokens than JSON) + `relate skill install` | `agent/toon.py`, `agent/TOON_BENCHMARK.md`, `agent/SKILL_DISCOVERY.md` |
| Neo4j Bolt push/pull bridge (live Neo4j 5 push verified 10 Dec 2026 in `docs/NEO4J-LIVE.md`; `--dry-run` works offline) | `scripts/push_to_neo4j.py`, `scripts/pull_from_neo4j.py` |

Full feature-by-feature proof with commands: `docs/RELATE.md`.

---

## Challenges we ran into

- **Cypher relationship isomorphism blocked same-class swaps:** one `MATCH` over `(:DrugClass)-[:USED_FOR]->(:Condition)<-[:USED_FOR]-(:DrugClass)` silently dropped valid swaps; splitting it into two `MATCH` clauses fixed CLI, agent and browser.
- **Clinical guardrails:** low-dose aspirin is an NSAID, so `Antiplatelet` / `Heart Protection` are separate classes; swaps never suggest a class-mate of the culprit, opioids or withdrawn drugs, and high-risk cabinets refuse swaps outright.
- **Data hygiene at scale:** parsing 253,973 rows of an open Indian medicine dataset with dose-sanity validation rejected 215 dose-typo rows and 66,000+ unmapped rows (`data/DECISIONS.md`, `data/AUDIT.md`).
- **Python / TypeScript vector parity:** bit-identical 64-dim trigram embeddings and a 10-cabinet WASM-vs-`.rl` parity test.
- **Honest evaluation:** our first held-out set became a development set the moment we fixed its gaps, so we wrote a second one blind and also measured plain Gemini against our graph.

---

## Accomplishments & honest limits

- **We tested against plain Gemini and published a result that did not flatter us:** on the blind set of 40 cases, Gemini alone (`gemini-3.1-flash-lite`, one run) scored **36/40**, our graph alone **26/40**, and AI + graph **37/40**, with **0/6** false alarms on clean controls (`eval/LLM-BASELINE.md`). Live app tries `gemini-3.5-flash-lite` first.
- **Blind held-out v2 (`eval/HELDOUT-V2.md`):** graph alone moved from 20/40 to 23, 24, and **26/40 (65%)** through general brand and FDA-label coverage work (not tuned to the cases), with **0/6** false alarms (flat table 13/40 as of 11 Dec). Every one of the 14 remaining misses includes a brand not yet in our graph.
- **Our own 40 cases (`eval/RESULTS.md`):** 40/40 for the graph (Gemini alone: 27 strict, 35 lenient; flat pairwise table: 9/40). These cases were used while building the rules, so 40/40 is not an independent score. Held-out v1 (30 cases) is also a development set (30/30 after data fixes).
- **Read-twice strip scanner (`docs/OCR.md`, real photos first; tuned on these sets):** on 38 openly licensed real Wikimedia photos (mostly European/US generic packs outside the Indian catalogue, 11 unreadable), **0** wrong auto-verifications, **0** exact Indian-catalogue Verified, **21/38 (55.3%)** *Please confirm* with the right medicine or ingredient in the 3 choices, **2/38 (5.3%)** without, **15/38 (39.5%)** *Can't read* (legacy single-reading matcher: 23/38). On 96 synthetic strips: **37** Verified right, **0** wrong, **55** *Please confirm*, **4** *Can't read*. On 8 in-app synthetic samples: **6** Verified right, **2** glare samples in *Please confirm*, **0** wrong.
- **Tests:** **244 Python tests** (`pytest tests agent/tests`) and **491 web tests** (67 Vitest files), plus Playwright accessibility (0 serious/critical axe issues), no-false-clear, and offline reload checks.
- **Biggest remaining gaps:** brand catalogue coverage (14 blind-set misses are missing brands), no licensed pharmacist review yet, and real-world curved/angled medicine packaging OCR.

---

## What we learned

- A shared knowledge layer plus a thin per-country brand layer is what makes "any country" cheap: the US pack reused every query unchanged.
- Engine-native guards (`db.classify`, `CREATE GRAPH TYPE`) beat regexes and hand-written validation.
- Reporting a modest blind score (26/40 graph, 36/40 Gemini alone, 37/40 together) and showing what each pair could not check earns more trust than a tuned 100%.

---

## What's next

- Pharmacist clinical review of the curated rules and sources, plus wider brand coverage in both packs.
- More countries as brand packs (UK, Brazil, Nigeria) on the same knowledge layer.
- Pediatric syrups, eye/ear drops, and better real-world curved-packaging OCR.

---

## Built with
`relate` · `neo4j` · `cypher` · `gemini` · `python` · `typescript` · `react` · `vite` · `webassembly` · `cytoscape-js` · `mcp` · `tesseract-js` · `google-antigravity` · `claude-code`
