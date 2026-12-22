# Relate → Neo4j, live (same graph, same Cypher)

MedClash keeps its graph in one embedded Relate file. The same graph can be pushed to a real Neo4j server, and the **same `.cypher` files in `queries/` run there unchanged**.

## Reproduce (about 2 minutes, Docker)

```bash
docker run -d --name medclash-neo4j -p 127.0.0.1:7474:7474 -p 127.0.0.1:7687:7687 \
  -e NEO4J_AUTH=neo4j/medclash-local neo4j:5-community
NEO4J_PASSWORD=medclash-local python scripts/push_to_neo4j.py      # Relate .rl -> Neo4j (Bolt)
NEO4J_PASSWORD=medclash-local python scripts/verify_neo4j_parity.py                          # counts + shared queries on Neo4j
```
Then open http://localhost:7474 (neo4j / medclash-local) and run, for example:
```cypher
MATCH p=(:Brand {key:'dolo650'})-[:CONTAINS]->(:Ingredient)<-[:CONTAINS]-(:Brand {key:'sinarest'}) RETURN p
```

## Result (run on 10 Dec 2026, neo4j:5-community, relate-db 1.6.0, India pack snapshot)

*(Note: this parity check ran on the 10 Dec 2026 India pack snapshot of 1,233 nodes and 1,861 relationships; the 22 Dec FDA label expansion later brought the current India pack to 1,233 nodes and 1,911 relationships — re-run the commands above to verify the latest build.)*

| Check | Relate (`data/medclash.rl`) | Neo4j 5 (after push) |
|---|---|---|
| Nodes | 1,233 | **1,233** |
| Relationships | 1,861 | **1,861** |
| Ingredients excluded from swaps (opioids, withdrawn, narrow-therapeutic-index) | 18 | **18** |
| Edges carrying an evidence level | 212 | **212** |
| `queries/duplicate_ingredient.cypher` (Dolo 650 + Sinarest) | 4,100 mg/day, major | **4,100 mg/day, major** |
| `queries/enzyme_clash.cypher` (Clopilet 75 + Omez 20) | CYP2C19, major | **CYP2C19, major** |
| `queries/safer_swap.cypher` (Voveran 50 with Telma 40) | paracetamol (Calpol 500), never another NSAID | **same** |

Why this matters: the household graph lives privately in one Relate file on the device (or in the browser via WASM + OPFS), and the identical model and queries scale up to Neo4j when a clinic or pharmacy wants a shared server, with no rewrite.
