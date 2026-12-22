# Connecting MedClash to Neo4j ("Connect When Needed")

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

MedClash checks medicines and reads strip photos **on your device** out of the box using a committed Relate file (`data/medclash.rl`) and `@relate/relate-wasm` in the browser — **no Neo4j server or cloud account is required** to use, test, or demo MedClash. (Optional network features: the AI second opinion sends medicine and food names to Google Gemini, and voice search uses your browser's speech service.)

When a community pharmacy, clinic, or family care team outgrows a single-device cupboard and wants a shared multi-user dashboard (Neo4j Browser, Bloom, or Aura Free), `scripts/push_to_neo4j.py` exports the exact same knowledge graph and household `(:Person)-[:TAKES]->(:Brand)` memory over Bolt.

---

## 1. Export `data/medclash.rl` to Neo4j (Aura Free or Local)

```bash
# Preview exact node and relationship counts offline (no neo4j driver required)
python scripts/push_to_neo4j.py --dry-run

# Install the optional Bolt driver only when you want to push to Neo4j
pip install neo4j

# Push to Neo4j Aura Free or a local Neo4j instance
NEO4J_URI="neo4j+s://<your-instance>.databases.neo4j.io" \
NEO4J_USER="neo4j" \
NEO4J_PASSWORD="<your-password>" \
python scripts/push_to_neo4j.py
```

The script creates `UNIQUE` constraints (`Brand.key`, `Ingredient.key`, `Enzyme.name`, `Food.key`, `DrugClass.name`, `Condition.name`, `Person.name`) and idempotently `MERGE`s all nodes and relationships (including `Food -[:INTERACTS_WITH]-> Ingredient` and `SPACE_APART` edges, 0 dropped) in batched `UNWIND` transactions.

### Native Relate CLI `push --dry-run` (HTTP Query API v2)

Relate v1.6.0 also includes a built-in `relate push` planner that inspects constraints and batches without touching the remote:

```bash
NEO4J_USERNAME=neo4j NEO4J_PASSWORD=dryrun-not-sent \
relate push --to "http://127.0.0.1:7474" --database ./data/medclash.rl \
  --merge-key Condition:name --merge-key DrugClass:name --merge-key Food:key \
  --dry-run --allow-plaintext
```

Observed live against `data/medclash.rl`: plans all **20 entity batches** (`Brand`, `Ingredient`, `Enzyme`, `Person`, `Condition`, `DrugClass`, `Food`, plus all relationship types) in one command (`nothing was sent`).

### Reverse Direction: Pull a Subgraph from Neo4j into Relate (`scripts/pull_from_neo4j.py`)

```bash
# Preview the pull plan offline
python scripts/pull_from_neo4j.py --person Grandpa --dry-run

# Offline round-trip verification (produces a standalone 57 KB .rl with constraints + brand_vec)
python scripts/pull_from_neo4j.py --person Grandpa --simulate-from data/medclash.rl --out /tmp/grandpa.rl

# Or native Relate CLI pull over HTTP Query API v2:
relate pull --from .env \
  --query "MATCH (p:Person {name:'Grandpa'})-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) RETURN p, t, b, c, i" \
  --database ./grandpa.rl
```

### Agent Ergonomics: Measured TOON Savings & `relate agent-context`

- **TOON (`--toon`) vs JSON:** Measured live via `python scripts/benchmark_toon.py` — **45.9% fewer tokens** on native `relate query --toon` vs compact `--json` (5 queries, up to 60.8%) and **59.7% fewer tokens** on `agent/ask.py` LLM context vs pretty JSON (54.8% vs compact JSON, up to 83.3%; full table in [`agent/TOON_BENCHMARK.md`](../agent/TOON_BENCHMARK.md)).
- **Compact agent briefing:** `relate agent-context` prints the full Relate v1.6.0 command/flag/exit-code briefing in a single call for autonomous agents.

---

## 2. Three Pharmacist Dashboard Cypher Queries

Once pushed into Neo4j, paste any of these queries into **Neo4j Browser** or **Aura Query**:

### Query 1 — Household Polypharmacy Risk Leaderboard
Ranks every tracked household member by active medicine count, direct drug-drug interactions, and duplicate-ingredient exposures so a pharmacist knows whom to counsel first.

```cypher
MATCH (p:Person)-[:TAKES]->(b:Brand)-[:CONTAINS]->(i:Ingredient)
WITH p, collect(DISTINCT b.name) AS medicines, collect(DISTINCT i) AS ings
OPTIONAL MATCH (p)-[:TAKES]->(b1:Brand)-[:CONTAINS]->(i1:Ingredient)
               -[ix:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)<-[:TAKES]-(p)
WHERE b1.key < b2.key
WITH p, medicines, count(DISTINCT ix) AS direct_interactions
OPTIONAL MATCH (p)-[:TAKES]->(d1:Brand)-[c1:CONTAINS]->(dup:Ingredient)<-[c2:CONTAINS]-(d2:Brand)<-[:TAKES]-(p)
WHERE d1.key < d2.key
RETURN p.name AS patient,
       p.age AS age,
       size(medicines) AS medicine_count,
       direct_interactions,
       count(DISTINCT dup) AS duplicate_ingredients,
       medicines
ORDER BY direct_interactions DESC, duplicate_ingredients DESC, medicine_count DESC;
```

### Query 2 — Multi-Enzyme CYP Bottleneck & Blocked Escape Route Audit
Finds every patient medicine whose **entire** hepatic CYP clearance pathway (`>= 2` enzymes) is simultaneously inhibited by other medicines in their cabinet — high-priority metabolic accumulation risks that pairwise tables miss.

```cypher
MATCH (p:Person)-[:TAKES]->(b:Brand)-[:CONTAINS]->(sub:Ingredient)-[:METABOLIZED_BY]->(e:Enzyme)
WITH p, b, sub, collect(DISTINCT e) AS enzymes
WHERE size(enzymes) >= 2
  AND all(enz IN enzymes WHERE EXISTS {
    MATCH (p)-[:TAKES]->(other:Brand)-[:CONTAINS]->(inh:Ingredient)-[:INHIBITS]->(enz)
    WHERE other.key <> b.key
  })
RETURN p.name AS patient,
       b.name AS vulnerable_brand,
       sub.name AS active_ingredient,
       [enz IN enzymes | enz.name] AS blocked_cyp_enzymes
ORDER BY p.name, b.name;
```

### Query 3 — Formulary Depth & Swap Coverage by Clinical Condition
Shows how many Indian brands and distinct generic active ingredients are available per clinical condition (`Fever & Pain`, `Acidity / GERD`, `Cholesterol`, etc.) so pharmacists can spot thin swap categories.

```cypher
MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(dc:DrugClass)-[:USED_FOR]->(cond:Condition)
RETURN cond.name AS condition,
       count(DISTINCT dc) AS drug_classes,
       count(DISTINCT i) AS generic_ingredients,
       count(DISTINCT b) AS indian_brands,
       collect(DISTINCT i.name)[0..6] AS sample_generics
ORDER BY indian_brands DESC, condition ASC;
```
