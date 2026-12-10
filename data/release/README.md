# MedClash India Graph — Open Dataset Release (`data/release/`)

> Information only, not medical advice. Check with your doctor or pharmacist.

A self-contained, single-file Relate graph (`medclash-india-graph.rl`), matching Cypher export (`medclash-india-graph.cypher`), and normalized CSVs (`csv/*.csv`) mapping **1,026 Indian medicine brands → 113 active ingredients → 6 CYP enzymes, 55 drug classes, 23 conditions, 7 Indian dietary/lifestyle modifiers, 111 direct interactions, and 13 dose-spacing rules** — with every interaction, enzyme, and spacing edge carrying `severity`/`strength`, `evidence_level`, and a public regulatory `source` URL.

See [SCHEMA.md](./SCHEMA.md) for the Mermaid schema diagram and [../DATASHEET.md](../DATASHEET.md) for full provenance, licensing, auditing, and limitations.

## Release Contents

| File | Description |
|---|---|
| `medclash-india-graph.rl` | Embedded Relate 1.6.0 database (`977` nodes, `1,340` edges, fulltext + vector indexes, declarative `GRAPH TYPE`) |
| `medclash-india-graph.cypher` | Deterministic Cypher export (loads directly into Relate Python, Relate WASM, or Neo4j) |
| `csv/*.csv` | 11 normalized UTF-8 CSV source tables (`brands`, `ingredients`, `contains`, `enzymes`, `foods`, `classes`, `conditions`, `interactions`, `food_interactions`, `spacing`, `household`) |
| `manifest.json` | Machine-readable counts, Relate version, license, and SHA-256 checksums |
| `SCHEMA.md` | Mermaid schema diagram + node/relationship/constraint reference |

---

## Use This Graph in Your Own Relate Project (10-Line Quickstarts)

### Python (`pip install relate-db`)

```python
import relate

db = relate.connect("data/release/medclash-india-graph.rl", read_only=True)
q = """
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[r:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key
RETURN b1.name AS brand1, b2.name AS brand2, r.severity AS severity, r.evidence_level AS evidence, r.effect AS effect
"""
assert db.classify(q, {"brands": ["ecosprin75", "brufen400"]}).query_type == "r"
for row in db.execute(q, {"brands": ["ecosprin75", "brufen400", "aldactone25", "telma40"]}):
    print(f"[{row['severity']}] {row['brand1']} + {row['brand2']} ({row['evidence']}): {row['effect']}")
db.close()
```

### JavaScript / Relate WASM (`npm install @relate/relate-wasm`)

```js
import fs from "node:fs";
import { initSync, RelateDb } from "@relate/relate-wasm";

initSync({ module: fs.readFileSync("node_modules/@relate/relate-wasm/relate_bg.wasm") });
const db = new RelateDb();
for (const line of fs.readFileSync("data/release/medclash-india-graph.cypher", "utf8").split(/\r?\n/)) {
  const s = line.trim().replace(/;$/, "");
  if (s && !s.startsWith("//")) db.execute(s, null);
}
const q = "MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[r:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand) WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key RETURN b1.name AS brand1, b2.name AS brand2, r.severity AS severity, r.evidence_level AS evidence";
const res = JSON.parse(db.execute(q, JSON.stringify({ brands: ["ecosprin75", "brufen400", "aldactone25", "telma40"] })));
console.log(res.rows);
```
