# MedClash Guide: CLI, agent, serving, screenshots

Moved out of the README so the front page stays skimmable. Counts are from current runs.

> **Information only, not medical advice. Check with your doctor or pharmacist.**

Two country packs ship in the repo: **India** (`data/medclash.rl`, the default) and **United States** (`data/medclash-us.rl`). The CLI selects one with `--country {in,us}`, for example `python -m medclash --country us household Mom` (Tylenol Extra Strength 500 + NyQuil Severe Cold & Flu: duplicate acetaminophen, 2,150 mg/day in the demo schedule).

## Setup and run

**3 commands to a first result (offline, zero API keys):**

```bash
# 1. Create venv and install medclash + dependencies
python -m venv .venv
.venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install relate-db==1.6.0 -e . pytest mcp google-genai

# 2. Inspect Grandpa's household cabinet, dose spacing, and daily timetable via the CLI
python -m medclash household Grandpa
python -m medclash --country us household Mom      # US pack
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

To connect any MCP-compatible AI client directly to `data/medclash.rl`, copy [`agent/mcp.json`](../agent/mcp.json) into your client's MCP config. See [`agent/README.md`](../agent/README.md) for details.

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

- **Committed Relate stores:** `data/medclash.rl` (India, 1,233 nodes, 1,861 relationships) and `data/medclash-us.rl` (US, 848 nodes, 1,203 relationships).
- **Browser WASM exports:** `data/export/medclash.cypher` (India, default) and `data/export/packs/{in,us}/` (`medclash.cypher` + `stats.json`).
- **Shared Cypher query set:** `queries/*.cypher` (12 named queries shared by CLI, MCP/agent and browser).
- **Rebuild deterministically from CSVs:** `python data/build.py`.

## Why a graph?

Flat lookup tables check one pair of generics at a time; vector search alone retrieves similar text without proving a mechanism. In MedClash, **every warning is a verifiable multi-hop path** in Relate.

**Reproducible 40-case offline ablation benchmark (`python eval/benchmark.py`, [`eval/RESULTS.md`](../eval/RESULTS.md)):** **MedClash on Relate scores 40/40 (100.0%)** — **34/34 clashes & spacing rules caught, 0 missed, 0 false alarms, 30/30 traps passed** (`p50` roughly 0.1-0.2 s per case on a developer laptop; run it yourself for your machine) vs **9/40 (22.5%)** for a flat pairwise generic interaction table (**5/34 caught, 29 missed, 0/30 traps passed**). **Held-out sets, reported honestly:** held-out v1 (`eval/heldout.jsonl`, 30 cases) was first scored 17/30 and has since been used to fix data gaps, so it is now a development set (30/30 today) and is not evidence of generalisation. **Blind held-out v2** (`eval/heldout_v2.jsonl`, 40 cases, 25 India + 15 US, written without reading the data) scored 20/40 on its first run and **24/40 (60%) after brand-coverage work and the 11 Dec data audit, 0/6 false alarms on negative controls** (flat table 13/40). Misses are brands missing from the graph, not rule failures; see [`eval/HELDOUT-V2.md`](../eval/HELDOUT-V2.md).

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

## Architecture & Screenshots

![MedClash Architecture](img/architecture.svg)

Full Relate feature matrix: **[`docs/RELATE.md`](RELATE.md)** · Architecture & Mermaid diagram: [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) · 90-second demo script: [`docs/DEMO.md`](DEMO.md) · Optional Neo4j Bolt bridge: [`docs/NEO4J.md`](NEO4J.md)

### Browser App Screenshots (`@relate/relate-wasm`)

| Household Clash Paths (Grandpa) | Show Cypher Proof |
|---|---|
| ![Grandpa clashes](img/web-grandpa-clashes.png) | ![Show Cypher](img/web-show-cypher.png) |

| Zero-Clash Swaps (`NOT EXISTS`) | Interactive Graph Explorer |
|---|---|
| ![Safer swaps](img/web-safer-swaps.png) | ![Graph explorer](img/web-graph-explorer.png) |

## Data sources and licences

Every enzyme and interaction edge in the graph carries a `source` property pointing to its primary reference:
- **Indian medicine brand-to-ingredient mappings:** Public Indian medicines datasets / CDSCO & pharmacy listings (open data, cited per brand).
- **CYP450 substrates, inhibitors, and inducers:** U.S. FDA *Drug Development and Drug Interactions: Table of Substrates, Inhibitors and Inducers* (`fda.gov`, public domain).
- **Direct drug-drug interactions & `max_daily_mg`:** U.S. FDA Drug Labels / openFDA `drug/label` API (CC0 / public domain).
- **Full source, licence, and clinical audit trails:** See [`data/raw/LICENSES.md`](../data/raw/LICENSES.md), [`data/raw/SOURCES.md`](../data/raw/SOURCES.md), and [`data/AUDIT.md`](../data/AUDIT.md). Automated CI checks run via [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

