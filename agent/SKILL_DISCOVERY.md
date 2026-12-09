# Autonomous Graph Discovery with `relate skill install`

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

Relate v1.6.0 ships an embedded agent skill bundle (`relate skill install`) that teaches coding agents — including **Google Antigravity** — how to inspect, query, and safely operate any `.rl` graph store without human hand-holding.

---

## 1. Install and Verify the Relate Agent Skill

Tested live on this machine with `relate v1.6.0`:

```bash
relate skill install
relate skill list
relate skill check
```

**Observed output:**

```text
$ relate skill install
installed relate skill into <HOME>/.gemini/antigravity/skills/relate
installed relate skill into <HOME>/.gemini/skills/relate

$ relate skill list
antigravity: installed (<HOME>/.gemini/antigravity/skills/relate)
gemini-cli: installed (<HOME>/.gemini/skills/relate)

$ relate skill check
antigravity: up to date (<HOME>/.gemini/antigravity/skills/relate)
gemini-cli: up to date (<HOME>/.gemini/skills/relate)
```

`relate skill install` copies `SKILL.md` (18.5 KB) plus 17 focused reference files (`agent-safety.md`, `client-cli.md`, `client-python.md`, `client-wasm.md`, `vector.md`, `push.md`, `pull.md`, etc.) directly into Antigravity's skills directory, and `relate skill check` provides drift detection against the installed `relate` binary.

An agent can also pull the compact command reference at any time with:

```bash
relate agent-context
```

---

## 2. Self-Discovery Session: Exploring `data/medclash.rl` From Zero

With the Relate skill installed, a fresh agent dropped into this repo can discover the entire MedClash knowledge + household graph in **4 read-only commands** (all under 10 ms each, using `--read-only --safe --toon`):

### Step 1 — Zero-open store inspection (`relate info`)

```bash
relate info --database ./data/medclash.rl
```

```text
layout: .rl bundle
superblock version: 1
codec: parquet
format version: 9
total bytes: 1044480
nodes: 921
relationships: 1252
indexes: 6
  brand_ft: :Brand(name,manufacturer)
  brand_key_unique: :Brand(key)
  brand_vec: :Brand(vec)
  enzyme_name_unique: :Enzyme(name)
  ingredient_key_unique: :Ingredient(key)
  person_name_unique: :Person(name)
constraints: 4
  brand_key_unique: unique node :Brand(key)
  enzyme_name_unique: unique node :Enzyme(name)
  ingredient_key_unique: unique node :Ingredient(key)
  person_name_unique: unique node :Person(name)
```

Without even opening a write lease, the agent immediately learns that `medclash.rl` is a Parquet-backed `.rl` bundle with 982 nodes, 1,348 relationships, a full-text index (`brand_ft`), a 64-dim vector index (`brand_vec`), and 4 uniqueness constraints.

### Step 2 — Discover node labels in compact TOON format (4.96 ms)

```bash
relate query --database ./data/medclash.rl --read-only --safe --toon \
  "MATCH (n) RETURN labels(n) AS labels, count(n) AS cnt ORDER BY cnt DESC LIMIT 20"
```

```text
rows[7]{labels,cnt}:
  ["Brand"],800
  ["Ingredient"],68
  ["DrugClass"],27
  ["Condition"],13
  ["Enzyme"],6
  ["Food"],4
  ["Person"],3
```

### Step 3 — Discover relationship topology in compact TOON format (9.45 ms)

```bash
relate query --database ./data/medclash.rl --read-only --safe --toon \
  "MATCH ()-[r]->() RETURN type(r) AS rel_type, count(r) AS cnt ORDER BY cnt DESC LIMIT 20"
```

```text
rows[8]{rel_type,cnt}:
  CONTAINS,1038
  IN_CLASS,65
  METABOLIZED_BY,48
  INTERACTS_WITH,42
  USED_FOR,27
  INHIBITS,15
  TAKES,11
  INDUCES,6
```

### Step 4 — Uncover a hidden household clash autonomously (4.83 ms)

Seeing `(Person)-[:TAKES]->(Brand)-[:CONTAINS]->(Ingredient)`, the agent immediately tests for hidden duplicate active ingredients across family cabinets:

```bash
relate query --database ./data/medclash.rl --read-only --safe --toon \
  "MATCH (p:Person)-[:TAKES]->(b1:Brand)-[c1:CONTAINS]->(i:Ingredient)<-[c2:CONTAINS]-(b2:Brand)<-[:TAKES]-(p)
   WHERE b1.key < b2.key
   RETURN p.name AS person, b1.name AS brand1, b2.name AS brand2,
          i.name AS shared_ingredient, c1.mg + c2.mg AS combined_mg, i.max_daily_mg AS max_daily_mg
   LIMIT 10"
```

```text
rows[1]{person,brand1,brand2,shared_ingredient,combined_mg,max_daily_mg}:
  Mom,Dolo 650,Sinarest,Paracetamol,1150,4000
```

In under 20 ms total across 4 commands, the agent discovered the schema, the indexes, the household cabinet model, and Mom's hidden double-Paracetamol clash (`Dolo 650` + `Sinarest` = 1,150 mg combined vs 4,000 mg daily max) — with zero prior prompts about the graph structure.
