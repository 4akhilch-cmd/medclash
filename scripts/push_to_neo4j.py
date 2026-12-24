"""Export MedClash's single-file Relate graph (`data/medclash.rl`) to Neo4j over Bolt.

Demonstrates Relate's "start local, connect when needed" workflow: MedClash runs
100% offline on `data/medclash.rl` (and in-browser via Relate WASM), and when a
clinic or pharmacy team wants a shared multi-user dashboard on Neo4j Aura Free
or local Neo4j, this script pushes the exact knowledge + household graph over Bolt.

Not required for any other MedClash command or test (`neo4j` is imported lazily).

Examples:
    # Preview counts and push plan offline (no Neo4j server or driver needed)
    python scripts/push_to_neo4j.py --dry-run

    # Push to Neo4j Aura Free or local Neo4j over Bolt
    NEO4J_URI=neo4j+s://<id>.databases.neo4j.io NEO4J_USER=neo4j NEO4J_PASSWORD=... \
        python scripts/push_to_neo4j.py
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = REPO_ROOT / "data" / "medclash.rl"

NODE_EXPORTS: list[tuple[str, str, str]] = [
    (
        "Brand",
        "key",
        "MATCH (n:Brand) RETURN n.key AS key, n.name AS name, n.manufacturer AS manufacturer, "
        "n.form AS form, n.source AS source, n.country AS country, coalesce(n.popular, 0) AS popular ORDER BY n.key",
    ),
    (
        "Ingredient",
        "key",
        "MATCH (n:Ingredient) RETURN n.key AS key, n.name AS name, "
        "n.max_daily_mg AS max_daily_mg, n.supplement AS supplement, n.display_unit AS display_unit, n.limit_note AS limit_note, n.source AS source, coalesce(n.excluded_from_swaps, false) AS excluded_from_swaps, n.exclusion_reason AS exclusion_reason ORDER BY n.key",
    ),
    (
        "Enzyme",
        "name",
        "MATCH (n:Enzyme) RETURN n.name AS name ORDER BY n.name",
    ),
    (
        "Food",
        "key",
        "MATCH (n:Food) RETURN n.key AS key, n.name AS name ORDER BY n.key",
    ),
    (
        "Meal",
        "key",
        "MATCH (n:Meal) RETURN n.key AS key, n.name AS name, n.name_hi AS name_hi, n.name_te AS name_te, "
        "n.search_words AS search_words ORDER BY n.key",
    ),
    (
        "DrugClass",
        "name",
        "MATCH (n:DrugClass) RETURN n.name AS name ORDER BY n.name",
    ),
    (
        "Condition",
        "name",
        "MATCH (n:Condition) RETURN n.name AS name ORDER BY n.name",
    ),
    (
        "Person",
        "name",
        "MATCH (n:Person) RETURN n.name AS name, n.age AS age ORDER BY n.name",
    ),
]

REL_EXPORTS: list[tuple[str, str, str]] = [
    (
        "CONTAINS",
        "MATCH (b:Brand)-[r:CONTAINS]->(i:Ingredient) "
        "RETURN b.key AS src, i.key AS dst, r.mg AS mg ORDER BY b.key, i.key",
        "UNWIND $rows AS row "
        "MATCH (b:Brand {key: row.src}), (i:Ingredient {key: row.dst}) "
        "MERGE (b)-[r:CONTAINS]->(i) SET r.mg = row.mg",
    ),
    (
        "METABOLIZED_BY",
        "MATCH (i:Ingredient)-[r:METABOLIZED_BY]->(e:Enzyme) "
        "RETURN i.key AS src, e.name AS dst, r.role AS role, r.source AS source, r.evidence_level AS evidence_level ORDER BY i.key, e.name",
        "UNWIND $rows AS row "
        "MATCH (i:Ingredient {key: row.src}), (e:Enzyme {name: row.dst}) "
        "MERGE (i)-[r:METABOLIZED_BY]->(e) SET r.role = row.role, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "INHIBITS_INGREDIENT",
        "MATCH (i:Ingredient)-[r:INHIBITS]->(e:Enzyme) "
        "RETURN i.key AS src, e.name AS dst, r.strength AS strength, r.source AS source, r.evidence_level AS evidence_level ORDER BY i.key, e.name",
        "UNWIND $rows AS row "
        "MATCH (i:Ingredient {key: row.src}), (e:Enzyme {name: row.dst}) "
        "MERGE (i)-[r:INHIBITS]->(e) SET r.strength = row.strength, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "INHIBITS_FOOD",
        "MATCH (f:Food)-[r:INHIBITS]->(e:Enzyme) "
        "RETURN f.key AS src, e.name AS dst, r.strength AS strength, r.source AS source, r.evidence_level AS evidence_level ORDER BY f.key, e.name",
        "UNWIND $rows AS row "
        "MATCH (f:Food {key: row.src}), (e:Enzyme {name: row.dst}) "
        "MERGE (f)-[r:INHIBITS]->(e) SET r.strength = row.strength, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "INDUCES_INGREDIENT",
        "MATCH (i:Ingredient)-[r:INDUCES]->(e:Enzyme) "
        "RETURN i.key AS src, e.name AS dst, r.strength AS strength, r.source AS source, r.evidence_level AS evidence_level ORDER BY i.key, e.name",
        "UNWIND $rows AS row "
        "MATCH (i:Ingredient {key: row.src}), (e:Enzyme {name: row.dst}) "
        "MERGE (i)-[r:INDUCES]->(e) SET r.strength = row.strength, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "INDUCES_FOOD",
        "MATCH (f:Food)-[r:INDUCES]->(e:Enzyme) "
        "RETURN f.key AS src, e.name AS dst, r.strength AS strength, r.source AS source, r.evidence_level AS evidence_level ORDER BY f.key, e.name",
        "UNWIND $rows AS row "
        "MATCH (f:Food {key: row.src}), (e:Enzyme {name: row.dst}) "
        "MERGE (f)-[r:INDUCES]->(e) SET r.strength = row.strength, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "IN_CLASS",
        "MATCH (i:Ingredient)-[:IN_CLASS]->(c:DrugClass) "
        "RETURN i.key AS src, c.name AS dst ORDER BY i.key, c.name",
        "UNWIND $rows AS row "
        "MATCH (i:Ingredient {key: row.src}), (c:DrugClass {name: row.dst}) "
        "MERGE (i)-[:IN_CLASS]->(c)",
    ),
    (
        "USED_FOR",
        "MATCH (c:DrugClass)-[:USED_FOR]->(cond:Condition) "
        "RETURN c.name AS src, cond.name AS dst ORDER BY c.name, cond.name",
        "UNWIND $rows AS row "
        "MATCH (c:DrugClass {name: row.src}), (cond:Condition {name: row.dst}) "
        "MERGE (c)-[:USED_FOR]->(cond)",
    ),
    (
        "INTERACTS_WITH",
        "MATCH (a:Ingredient)-[r:INTERACTS_WITH]->(b:Ingredient) "
        "RETURN a.key AS src, b.key AS dst, r.severity AS severity, r.effect AS effect, r.source AS source, r.evidence_level AS evidence_level "
        "ORDER BY a.key, b.key",
        "UNWIND $rows AS row "
        "MATCH (a:Ingredient {key: row.src}), (b:Ingredient {key: row.dst}) "
        "MERGE (a)-[r:INTERACTS_WITH]->(b) "
        "SET r.severity = row.severity, r.effect = row.effect, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "INTERACTS_WITH_FOOD",
        "MATCH (f:Food)-[r:INTERACTS_WITH]->(i:Ingredient) "
        "RETURN f.key AS src, i.key AS dst, r.severity AS severity, r.effect AS effect, r.source AS source, r.evidence_level AS evidence_level "
        "ORDER BY f.key, i.key",
        "UNWIND $rows AS row "
        "MATCH (f:Food {key: row.src}), (i:Ingredient {key: row.dst}) "
        "MERGE (f)-[r:INTERACTS_WITH]->(i) "
        "SET r.severity = row.severity, r.effect = row.effect, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "SPACE_APART_DRUG",
        "MATCH (a:Ingredient)-[r:SPACE_APART]->(b:Ingredient) "
        "RETURN a.key AS src, b.key AS dst, r.hours AS hours, r.reason AS reason, r.source AS source, r.evidence_level AS evidence_level "
        "ORDER BY a.key, b.key",
        "UNWIND $rows AS row "
        "MATCH (a:Ingredient {key: row.src}), (b:Ingredient {key: row.dst}) "
        "MERGE (a)-[r:SPACE_APART]->(b) "
        "SET r.hours = row.hours, r.reason = row.reason, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "SPACE_APART_FOOD",
        "MATCH (i:Ingredient)-[r:SPACE_APART]->(f:Food) "
        "RETURN i.key AS src, f.key AS dst, r.hours AS hours, r.reason AS reason, r.source AS source, r.evidence_level AS evidence_level "
        "ORDER BY i.key, f.key",
        "UNWIND $rows AS row "
        "MATCH (i:Ingredient {key: row.src}), (f:Food {key: row.dst}) "
        "MERGE (i)-[r:SPACE_APART]->(f) "
        "SET r.hours = row.hours, r.reason = row.reason, r.source = row.source, r.evidence_level = row.evidence_level",
    ),
    (
        "HAS",
        "MATCH (m:Meal)-[r:HAS]->(f:Food) RETURN m.key AS src, f.key AS dst ORDER BY m.key, f.key",
        "UNWIND $rows AS row "
        "MATCH (m:Meal {key: row.src}), (f:Food {key: row.dst}) "
        "MERGE (m)-[r:HAS]->(f)",
    ),
    (
        "TAKES",
        "MATCH (p:Person)-[r:TAKES]->(b:Brand) "
        "RETURN p.name AS src, b.key AS dst, r.dose AS dose, r.doses_per_day AS doses_per_day, r.since AS since "
        "ORDER BY p.name, b.key",
        "UNWIND $rows AS row "
        "MATCH (p:Person {name: row.src}), (b:Brand {key: row.dst}) "
        "MERGE (p)-[r:TAKES]->(b) "
        "SET r.dose = row.dose, r.doses_per_day = row.doses_per_day, r.since = row.since",
    ),
]

NEO4J_CONSTRAINTS: list[str] = [
    "CREATE CONSTRAINT brand_key_unique IF NOT EXISTS FOR (b:Brand) REQUIRE b.key IS UNIQUE",
    "CREATE CONSTRAINT ingredient_key_unique IF NOT EXISTS FOR (i:Ingredient) REQUIRE i.key IS UNIQUE",
    "CREATE CONSTRAINT enzyme_name_unique IF NOT EXISTS FOR (e:Enzyme) REQUIRE e.name IS UNIQUE",
    "CREATE CONSTRAINT food_key_unique IF NOT EXISTS FOR (f:Food) REQUIRE f.key IS UNIQUE",
    "CREATE CONSTRAINT meal_key_unique IF NOT EXISTS FOR (m:Meal) REQUIRE m.key IS UNIQUE",
    "CREATE CONSTRAINT drugclass_name_unique IF NOT EXISTS FOR (c:DrugClass) REQUIRE c.name IS UNIQUE",
    "CREATE CONSTRAINT condition_name_unique IF NOT EXISTS FOR (c:Condition) REQUIRE c.name IS UNIQUE",
    "CREATE CONSTRAINT person_name_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.name IS UNIQUE",
]


def extract_from_relate(db_path: Path) -> dict[str, Any]:
    """Read all MedClash nodes and relationships from a single-file `.rl` store."""
    if not db_path.exists():
        raise FileNotFoundError(f"Relate database not found: {db_path}")

    nodes: dict[str, list[dict[str, Any]]] = {}
    rels: dict[str, list[dict[str, Any]]] = {}

    db = relate.connect(str(db_path), read_only=True)
    try:
        for label, _key_prop, query in NODE_EXPORTS:
            nodes[label] = [dict(r) for r in db.execute(query)]
        for rel_name, query, _merge_stmt in REL_EXPORTS:
            rels[rel_name] = [dict(r) for r in db.execute(query)]
    finally:
        db.close()

    return {
        "nodes": nodes,
        "relationships": rels,
        "summary": {
            "total_nodes": sum(len(v) for v in nodes.values()),
            "total_relationships": sum(len(v) for v in rels.values()),
            "node_counts": {k: len(v) for k, v in nodes.items()},
            "relationship_counts": {k: len(v) for k, v in rels.items()},
        },
    }


def _node_merge_cypher(label: str, key_prop: str) -> str:
    return f"UNWIND $rows AS row MERGE (n:{label} {{{key_prop}: row.{key_prop}}}) SET n += row"


def push_to_neo4j(
    payload: dict[str, Any],
    uri: str,
    user: str,
    password: str,
    database: str | None = None,
    clear_existing: bool = False,
) -> dict[str, Any]:
    """Push extracted Relate graph batches into Neo4j (Aura Free or local) over Bolt."""
    try:
        from neo4j import GraphDatabase  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "The optional `neo4j` Python driver is not installed. Run `pip install neo4j` to push over Bolt."
        ) from exc

    driver = GraphDatabase.driver(uri, auth=(user, password))
    try:
        driver.verify_connectivity()
        session_kwargs: dict[str, Any] = {"database": database} if database else {}
        with driver.session(**session_kwargs) as session:
            if clear_existing:
                session.run("MATCH (n) DETACH DELETE n")
            for stmt in NEO4J_CONSTRAINTS:
                session.run(stmt)
            for label, key_prop, _q in NODE_EXPORTS:
                rows = payload["nodes"][label]
                if rows:
                    session.run(_node_merge_cypher(label, key_prop), rows=rows)
            for rel_name, _q, merge_stmt in REL_EXPORTS:
                rows = payload["relationships"][rel_name]
                if rows:
                    session.run(merge_stmt, rows=rows)
    finally:
        driver.close()

    return payload["summary"]


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Push MedClash's single-file Relate graph (data/medclash.rl) to Neo4j over Bolt."
    )
    parser.add_argument("--db", type=Path, default=DEFAULT_DB_PATH, help="Path to data/medclash.rl")
    parser.add_argument("--uri", default=os.environ.get("NEO4J_URI", "bolt://localhost:7687"))
    parser.add_argument("--user", default=os.environ.get("NEO4J_USER", "neo4j"))
    parser.add_argument("--password", default=os.environ.get("NEO4J_PASSWORD", ""))
    parser.add_argument("--database", default=os.environ.get("NEO4J_DATABASE") or None)
    parser.add_argument(
        "--clear",
        action="store_true",
        help="Detach-delete existing Neo4j nodes before importing (use on a dedicated sandbox DB).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Extract from Relate and print the push summary without connecting to Neo4j.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    payload = extract_from_relate(args.db)
    if args.dry_run:
        print(json.dumps({"mode": "dry_run", "target_uri": args.uri, **payload["summary"]}, indent=2))
        return 0
    if not args.password:
        print(
            "Error: set NEO4J_PASSWORD (or pass --password) to push to Neo4j, or use --dry-run.",
            file=sys.stderr,
        )
        return 2
    summary = push_to_neo4j(
        payload,
        uri=args.uri,
        user=args.user,
        password=args.password,
        database=args.database,
        clear_existing=args.clear,
    )
    print(json.dumps({"mode": "pushed", "target_uri": args.uri, **summary}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
