"""Graph vs SQL: the same three MedClash questions, asked of the same data, in Cypher on Relate and in SQL on SQLite.

The graph in data/medclash.rl is copied into normalized SQLite tables (one table per node and relationship type).
For each question both engines answer the same random cabinets; the script checks the answers are identical,
then reports query length, join count and median latency. Writes docs/GRAPH-VS-SQL.md.

    python scripts/graph_vs_sql.py            # India pack (data/medclash.rl)
"""
from __future__ import annotations

import random
import sqlite3
import statistics
import sys
import time
from pathlib import Path

import relate

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from push_to_neo4j import extract_from_relate  # noqa: E402

DB = ROOT / "data" / "medclash.rl"

QUESTIONS = [
    {
        "id": "hidden_duplicate",
        "title": "Two cabinet brands hide the same ingredient (2 hops)",
        "cypher": """
MATCH (b1:Brand)-[:CONTAINS]->(i:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key < b2.key
RETURN b1.key AS a, b2.key AS b, i.key AS via
""",
        "sql": """
SELECT c1.brand AS a, c2.brand AS b, c1.ing AS via
FROM contains c1
JOIN contains c2 ON c2.ing = c1.ing
WHERE c1.brand IN ({ph}) AND c2.brand IN ({ph}) AND c1.brand < c2.brand
""",
    },
    {
        "id": "enzyme_clash",
        "title": "One medicine blocks or speeds the liver enzyme that clears another (4 hops)",
        "cypher": """
MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme)<-[r:INHIBITS|INDUCES]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key <> b2.key AND i1.key <> i2.key
  AND NOT (coalesce(m.role, '') = 'minor' AND coalesce(r.strength, '') = 'weak')
RETURN b1.key AS a, b2.key AS b, e.name AS via
""",
        "sql": """
SELECT c1.brand AS a, c2.brand AS b, mb.enzyme AS via
FROM contains c1
JOIN metabolized_by mb ON mb.ing = c1.ing
JOIN (SELECT ing, enzyme, strength FROM inhibits
      UNION ALL
      SELECT ing, enzyme, strength FROM induces) mod ON mod.enzyme = mb.enzyme
JOIN contains c2 ON c2.ing = mod.ing
WHERE c1.brand IN ({ph}) AND c2.brand IN ({ph}) AND c1.brand <> c2.brand AND c1.ing <> mod.ing
  AND NOT (COALESCE(mb.role, '') = 'minor' AND COALESCE(mod.strength, '') = 'weak')
""",
    },
    {
        "id": "class_inherited_clash",
        "title": "A candidate swap whose drug class has a member that interacts with the cabinet (5 hops, NOT EXISTS)",
        "cypher": """
MATCH (alt:Brand)
WHERE NOT alt.key IN $brands
  AND EXISTS {
    MATCH (alt)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(:DrugClass)<-[:IN_CLASS]-(:Ingredient)-[:INTERACTS_WITH]-(:Ingredient)<-[:CONTAINS]-(o:Brand)
    WHERE o.key IN $brands
  }
RETURN alt.key AS a, '' AS b, '' AS via
""",
        "sql": """
SELECT b.key AS a, '' AS b, '' AS via
FROM brand b
WHERE b.key NOT IN ({ph})
  AND EXISTS (
    SELECT 1
    FROM contains ca
    JOIN in_class k1 ON k1.ing = ca.ing
    JOIN in_class k2 ON k2.cls = k1.cls AND k2.ing <> k1.ing  -- Cypher never reuses an edge in one path
    JOIN (SELECT a AS x, b AS y FROM interacts
          UNION ALL
          SELECT b AS x, a AS y FROM interacts) ix ON ix.x = k2.ing
    JOIN contains co ON co.ing = ix.y
    WHERE ca.brand = b.key AND co.brand IN ({ph})
  )
""",
    },
]


def build_sqlite(payload: dict) -> sqlite3.Connection:
    con = sqlite3.connect(":memory:")
    n, r = payload["nodes"], payload["relationships"]
    con.executescript(
        """
CREATE TABLE brand(key TEXT PRIMARY KEY, name TEXT);
CREATE TABLE contains(brand TEXT, ing TEXT, mg REAL);
CREATE TABLE metabolized_by(ing TEXT, enzyme TEXT, role TEXT);
CREATE TABLE inhibits(ing TEXT, enzyme TEXT, strength TEXT);
CREATE TABLE induces(ing TEXT, enzyme TEXT, strength TEXT);
CREATE TABLE interacts(a TEXT, b TEXT, severity TEXT);
CREATE TABLE in_class(ing TEXT, cls TEXT);
CREATE INDEX c_b ON contains(brand); CREATE INDEX c_i ON contains(ing);
CREATE INDEX mb_i ON metabolized_by(ing); CREATE INDEX mb_e ON metabolized_by(enzyme);
CREATE INDEX inh_e ON inhibits(enzyme); CREATE INDEX ind_e ON induces(enzyme);
CREATE INDEX ix_a ON interacts(a); CREATE INDEX ix_b ON interacts(b);
CREATE INDEX k_i ON in_class(ing); CREATE INDEX k_c ON in_class(cls);
"""
    )
    con.executemany("INSERT INTO brand VALUES (?,?)", [(b["key"], b["name"]) for b in n["Brand"]])
    con.executemany("INSERT INTO contains VALUES (?,?,?)", [(x["src"], x["dst"], x.get("mg")) for x in r["CONTAINS"]])
    con.executemany("INSERT INTO metabolized_by VALUES (?,?,?)", [(x["src"], x["dst"], x.get("role")) for x in r["METABOLIZED_BY"]])
    con.executemany("INSERT INTO inhibits VALUES (?,?,?)", [(x["src"], x["dst"], x.get("strength")) for x in r["INHIBITS_INGREDIENT"]])
    con.executemany("INSERT INTO induces VALUES (?,?,?)", [(x["src"], x["dst"], x.get("strength")) for x in r["INDUCES_INGREDIENT"]])
    con.executemany("INSERT INTO interacts VALUES (?,?,?)", [(x["src"], x["dst"], x.get("severity")) for x in r["INTERACTS_WITH"]])
    con.executemany("INSERT INTO in_class VALUES (?,?)", [(x["src"], x["dst"]) for x in r["IN_CLASS"]])
    return con


def lines(q: str) -> int:
    return len([l for l in q.strip().splitlines() if l.strip()])


def joins(q: str) -> int:
    return q.upper().count(" JOIN ") + q.upper().count("\nJOIN ")


def main() -> int:
    payload = extract_from_relate(DB)
    con = build_sqlite(payload)
    gdb = relate.connect(str(DB), read_only=True)
    keys = [b["key"] for b in payload["nodes"]["Brand"]]
    rng = random.Random(42)
    cabinets = [["dolo650", "sinarest"], ["clopilet75", "omez20"], ["voveran50", "telma40"]]
    cabinets += [rng.sample(keys, rng.randint(2, 6)) for _ in range(197)]

    results = []
    for q in QUESTIONS:
        tg, ts, hits = [], [], 0
        for cab in cabinets:
            t = time.perf_counter()
            g = sorted({(r["a"], r["b"], r["via"]) for r in (dict(x) for x in gdb.execute(q["cypher"], {"brands": cab}))})
            tg.append((time.perf_counter() - t) * 1000)
            ph = ",".join("?" * len(cab))
            sql = q["sql"].format(ph=ph)
            args = cab * sql.count("({ph})".format(ph=ph))
            t = time.perf_counter()
            s = sorted(set(con.execute(sql, args).fetchall()))
            ts.append((time.perf_counter() - t) * 1000)
            if g != s:
                print(f"MISMATCH {q['id']} {cab}\n graph={g[:5]}\n sql={s[:5]}")
                return 1
            hits += bool(g)
        results.append({**q, "graph_ms": statistics.median(tg), "sql_ms": statistics.median(ts), "hits": hits})
        print(f"{q['id']}: identical on {len(cabinets)} cabinets ({hits} with findings); "
              f"Cypher {lines(q['cypher'])} lines / median {statistics.median(tg):.2f} ms; "
              f"SQL {lines(q['sql'])} lines, {joins(q['sql'])} joins / median {statistics.median(ts):.2f} ms")

    out = [
        "# Graph vs SQL: the same questions, the same data",
        "",
        "Generated by `python scripts/graph_vs_sql.py`. The India graph in `data/medclash.rl` is copied into normalized,",
        "indexed SQLite tables (one per node and relationship type). Each question is asked of "
        f"**{len(cabinets)} cabinets** (3 demo cabinets + random ones) on both engines, and the script stops if any answer differs.",
        "",
        "| Question | Same answers | Cypher (Relate) | SQL (SQLite) | Median latency, Relate / SQLite |",
        "|---|---|---|---|---|",
    ]
    for r in results:
        out.append(
            f"| {r['title']} | yes, {len(cabinets)}/{len(cabinets)} | {lines(r['cypher'])} lines, 0 joins | "
            f"{lines(r['sql'])} lines, {joins(r['sql'])} joins | {r['graph_ms']:.2f} ms / {r['sql_ms']:.2f} ms |"
        )
    out += [
        "",
        "**What this shows.** Both engines are correct and both are fast at this size; SQLite is a mature C engine and wins raw",
        "latency on small tables. The difference is in the question itself: each extra hop in Cypher is one more arrow in the",
        "pattern, while in SQL it is one more join (plus a UNION for every undirected or either-type edge). The 5-hop",
        "class-inheritance rule that keeps NSAID-to-NSAID swaps out is one readable pattern inside `NOT EXISTS` in",
        "`queries/safer_swap.cypher`; the SQL version needs a self-join on the class table and a UNION to walk interactions both ways.",
        "",
        "Getting identical answers also took one extra SQL condition (`k2.ing <> k1.ing`): a Cypher path never uses the same",
        "relationship twice, while SQL happily joins a row to itself. Our first SQL draft returned extra swaps until that was added,",
        "the kind of silent difference a hand-written join hides.",
        "",
        "Timings are from one laptop run (Python `relate-db` 1.6.0 vs `sqlite3`), median per query; they are indicative, not a",
        "benchmark of either engine.",
        "",
    ]
    for r in results:
        out += [f"## {r['title']}", "", "```cypher", r["cypher"].strip(), "```", "", "```sql", r["sql"].strip().replace("({ph})", "(...)"), "```", ""]
    (ROOT / "docs" / "GRAPH-VS-SQL.md").write_text("\n".join(out), encoding="utf-8")
    print("wrote docs/GRAPH-VS-SQL.md")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
