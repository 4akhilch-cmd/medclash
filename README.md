# MedClash

**One graph for any family's medicine cabinet. Built on Relate.**

**[▶ Try it live: medclash.vercel.app](https://medclash.vercel.app)** (no install, runs fully in your browser) · **[▶ Demo video](https://youtu.be/afncut5KQ5E)** · **[3-minute judge path](JUDGES.md)**

![MedClash: US Tylenol + NyQuil, then India Dolo 650 + Sinarest, as Relate graph paths](docs/img/hero.gif)

**Hook.** In the US, Tylenol Extra Strength and NyQuil Severe Cold & Flu both contain acetaminophen, so a caregiver who treats a fever and a cold at once can double up without any strip warning them: CDC researchers estimate [78,414 US emergency-department visits a year](https://pubmed.ncbi.nlm.nih.gov/21565648/) for non-abuse-related acetaminophen overdoses (Budnitz et al., *Am J Prev Med* 2011; NEISS 2006-07, about 17% of them therapeutic misadventures), and the [FDA says](https://www.fda.gov/drugs/safe-use-over-counter-pain-relievers-and-fever-reducers/acetaminophen) not to use more than one acetaminophen-containing product at a time. India is the hardest case: one ingredient, hundreds of brands (**77 of 1,026** Indian brands in our data contain paracetamol), so **Dolo 650** + **Sinarest** reach **4,100 mg/day** against the [4,000 mg/day FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information), in a country where [49% of adults 60+ live with polypharmacy](https://pmc.ncbi.nlm.nih.gov/articles/PMC8173298/).

<sub>On the 4,000 mg ceiling: it is the FDA maximum on OTC labels for healthy adults. Some manufacturers label 3,000-3,250 mg/day, and lower limits apply with liver disease or regular alcohol use. MedClash flags the 4,000 mg ceiling and still shows the daily total, so a stricter limit can be checked by eye.</sub>

> **Information only, not medical advice. Check with your doctor or pharmacist.**

## Proof

| Ablation, 40 cases | Blind held-out v2, 40 cases | Tests |
|---|---|---|
| **40/40** vs **9/40** for a flat pairwise table ([`eval/RESULTS.md`](eval/RESULTS.md)) | **24/40**, **0/6 false alarms**; written blind, reported as-is ([`eval/HELDOUT-V2.md`](eval/HELDOUT-V2.md)); separate typo/spoken/Devanagari/Telugu name set: **14/15** ([`eval/RESULTS.md`](eval/RESULTS.md)), not part of the blind score |  **106 + 24** Python, **54** web (Vitest), all offline |

## Try it in 10 seconds

**Live app (zero install, runs Relate in your browser):** **[medclash.vercel.app](https://medclash.vercel.app)**

**One click to a clash:** [US Mom: Tylenol + NyQuil, 4,300 mg/day](https://medclash.vercel.app/#country=us&person=Mom) · [India Mom: Dolo 650 + Sinarest, 4,100 mg/day](https://medclash.vercel.app/#country=in&person=Mom)

```bash
git clone <this repo> && cd medclash && python -m venv .venv && .venv/Scripts/activate   # macOS/Linux: source .venv/bin/activate
pip install relate-db==1.6.0 -e . && python -m medclash --country us household Mom && python -m medclash household Mom   # US, then India
cd web && npm install && npm run dev                                                          # the browser app
```

## Why Relate

**Relate mode: single file.** Each country's whole graph (medicine knowledge plus household memory) is one embedded `.rl` file in this repo: [`data/medclash.rl`](data/medclash.rl) (India) and [`data/medclash-us.rl`](data/medclash-us.rl) (US). One file needs no server, so the same graph serves the CLI, the caregiver agent and Relate's MCP server, and the browser app loads the same build in WebAssembly.

| Relate feature | Where in this repo |
|---|---|
| Embedded single-file `.rl` store (knowledge + household memory) | [`data/medclash.rl`](data/medclash.rl) (India), [`data/medclash-us.rl`](data/medclash-us.rl) (US), built by [`data/build.py`](data/build.py) |
| `@relate/relate-wasm` + OPFS in the browser, no backend | [`web/src/db.ts`](web/src/db.ts), [`web/src/opfsSync.ts`](web/src/opfsSync.ts), [`web/src/relateOpfs.worker.ts`](web/src/relateOpfs.worker.ts) |
| Cypher 25 / GQL, 12 shared named queries | [`queries/*.cypher`](queries/) (GQL `INSERT` blocking tested in [`web/tests/playground.test.ts`](web/tests/playground.test.ts)) |
| `CREATE GRAPH TYPE` schema (65 schema + 4 unique = 69 constraints) | [`data/build.py`](data/build.py) (`medclash_schema`) |
| `db.classify` read-only guard for the Cypher Playground | [`web/src/db.ts`](web/src/db.ts) |
| `NOT EXISTS` swap suggestions (never called "safe") | [`queries/safer_swap.cypher`](queries/safer_swap.cypher) |
| Fulltext + vector brand search (`brand_ft`, `brand_vec`) | [`queries/find_brand_hybrid.cypher`](queries/find_brand_hybrid.cypher), [`queries/find_brand.cypher`](queries/find_brand.cypher) |
| TOON compact output (45.9%-59.7% fewer tokens) | [`agent/toon.py`](agent/toon.py), [`agent/TOON_BENCHMARK.md`](agent/TOON_BENCHMARK.md) |
| MCP via `relate serve --mcp stdio --read-only --safe` | [`agent/mcp.json`](agent/mcp.json), [`agent/mcp/`](agent/mcp/), [`agent/mcp/TRANSCRIPT.md`](agent/mcp/TRANSCRIPT.md) |
| `relate skill install` | [`agent/SKILL_DISCOVERY.md`](agent/SKILL_DISCOVERY.md) |
| Cypher vs SQL on the same data: identical answers on 200 cabinets, half the query length, zero joins (SQLite is faster on raw latency; numbers published) | [`docs/GRAPH-VS-SQL.md`](docs/GRAPH-VS-SQL.md), [`scripts/graph_vs_sql.py`](scripts/graph_vs_sql.py) |
| Same graph and the same `.cypher` files on a live Neo4j 5 server (Bolt push, counts match 1,233 / 1,861) | [`docs/NEO4J-LIVE.md`](docs/NEO4J-LIVE.md), [`scripts/push_to_neo4j.py`](scripts/push_to_neo4j.py) |

Every row, with the command to see it live: [`docs/RELATE.md`](docs/RELATE.md).

## How it works

```mermaid
flowchart LR
    B["Brand<br/>Dolo 650, Tylenol"] -->|CONTAINS mg| I[Ingredient]
    I -->|IN_CLASS| C[DrugClass]
    I -->|METABOLIZED_BY| E[Enzyme]
    I -->|INTERACTS_WITH| I
    F["Food<br/>grapefruit, dairy"] -->|INHIBITS| E
    I -->|SPACE_APART| F
    P["Person<br/>Mom, Grandpa"] -->|TAKES| B
```

Every warning is a multi-hop path through this graph, with an FDA or DailyMed source on the edge. Two country packs (India: 1,233 nodes, 1,861 relationships; US: 848 nodes, 1,203 relationships) share one ingredient/enzyme/interaction layer, and the browser app, CLI and caregiver agent all run the same 12 queries. The agent never writes free-form Cypher and never calls any medicine "safe": with no path, it says "no clash found in our data".

## Docs

- [`JUDGES.md`](JUDGES.md): a 3-minute judge path
- [`docs/GUIDE.md`](docs/GUIDE.md): CLI, agent, MCP/HTTP/Bolt serving, household memory, screenshots, sample output
- [`docs/RELATE.md`](docs/RELATE.md): Relate feature-by-feature proof
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): system diagram, full graph model and counts, design decisions
- [`docs/DEVPOST.md`](docs/DEVPOST.md): the submission story
- [`docs/NEO4J.md`](docs/NEO4J.md): optional Neo4j Bolt bridge · [`docs/DEMO.md`](docs/DEMO.md): demo script
- [`eval/RESULTS.md`](eval/RESULTS.md), [`eval/HELDOUT-V2.md`](eval/HELDOUT-V2.md): benchmarks · [`data/release/`](data/release/): reusable India graph dataset
- Sources and licences: [`data/raw/LICENSES.md`](data/raw/LICENSES.md), [`data/raw/SOURCES.md`](data/raw/SOURCES.md), [`data/AUDIT.md`](data/AUDIT.md)

## Disclosure

MedClash uses only open, cited data. No patient data is collected, stored remotely or sent anywhere: the default mode makes zero network calls and needs no API keys. The optional `--gemini` phrasing mode sends only the already-computed evidence payload (never free-form Cypher) to the Gemini API when you supply your own key. The `relate-db==1.6.0` package is pinned in `requirements.txt` and `pyproject.toml`.

## Clinical scope and limitations

- **What it checks:** duplicate ingredients (with daily totals at household doses), two medicines from the same drug class, enzyme (CYP) paths, direct interactions, food interactions and dose spacing. It is not a diagnosis tool and does not judge whether a medicine is right for a person.
- **Coverage:** 1,026 Indian and 641 US brands mapped to 113 ingredients, with 139 interaction edges. A name that matches no brand, or matches several products, is reported as **not checked**, never as "no clash".
- **Adult label doses only:** no children's dosing, no kidney or liver dose adjustment, no pregnancy or breastfeeding guidance, no allergies.
- **High-risk cabinets get no swap suggestions:** with a blood thinner, an ACE inhibitor or ARB plus a diuretic, lithium or methotrexate, MedClash says "Ask a pharmacist before changing anything in this cabinet" ([`queries/high_risk_cabinet.cypher`](queries/high_risk_cabinet.cypher)).
- **Sources:** FDA drug labels (DailyMed) and FDA safety communications, cited on every edge. The data has not yet been reviewed by a licensed pharmacist.
- **Demo households** (Mom, Dad, Grandpa) are synthetic, not real patients.
- **Found an error?** Please [open an issue](https://github.com/4akhilch-cmd/medclash/issues) with the medicine names and the source you checked.

## Disclaimer

**Information only, not medical advice. Check with your doctor or pharmacist.** MedClash never labels any combination "safe": when no interaction path exists in the curated dataset, it reports *"no clash found in our data"*.

---

Built with **Google Antigravity** and **Relate by Neo4j**. Licensed under the [MIT License](LICENSE).
