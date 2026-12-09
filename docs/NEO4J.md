# Connecting MedClash to Neo4j ("Connect When Needed")

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

MedClash runs **100% offline** out of the box on a single committed Relate file (`data/medclash.rl`) and in the browser via `@relate/relate-wasm` — **no Neo4j server or cloud account is required** to use, test, or demo MedClash.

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

The script creates `UNIQUE` constraints (`Brand.key`, `Ingredient.key`, `Enzyme.name`, `Food.key`, `DrugClass.name`, `Condition.name`, `Person.name`) and idempotently `MERGE`s all nodes and relationships in batched `UNWIND` transactions.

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
