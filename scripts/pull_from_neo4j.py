"""Pull a scoped MedClash subgraph from Neo4j (Aura Free or local) into a single-file Relate `.rl` store.

Reverse mirror of `scripts/push_to_neo4j.py`: when a clinic or family starts from a shared
Neo4j database and wants an offline, portable single-file `.rl` bundle for one patient's
household cabinet (or a clinical condition slice), this script pulls the subgraph over Bolt
and materializes it into a self-contained Relate `.rl` file complete with uniqueness
constraints and the 64-dim `brand_vec` cosine vector index.

Also supports `--dry-run` and `--simulate-from <source.rl>` so the full pull-into-Relate
pipeline can be tested and verified 100% offline with zero Neo4j server or API keys.

Note: Relate CLI v1.6.0 also ships native HTTP Query API v2 commands:
    relate pull --from .env --query "MATCH (p:Person {name:'Grandpa'})-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) RETURN p, t, b, c, i" --database ./grandpa.rl
    relate push --to .env --database ./data/medclash.rl --dry-run

Examples:
    # Preview the pull query & schema plan offline (no Neo4j server needed)
    python scripts/pull_from_neo4j.py --person Grandpa --dry-run

    # Offline round-trip verification (simulates a Neo4j subgraph response into a new .rl file)
    python scripts/pull_from_neo4j.py --person Grandpa --simulate-from data/medclash.rl --out /tmp/grandpa_sub.rl

    # Pull live from Neo4j Aura Free or local Neo4j over Bolt
    NEO4J_URI=neo4j+s://<id>.databases.neo4j.io NEO4J_USER=neo4j NEO4J_PASSWORD=... \\
        python scripts/pull_from_neo4j.py --person Grandpa --out ./grandpa_cabinet.rl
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
DATA_DIR = REPO_ROOT / "data"
if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from medclash.trigram import DIM, trigram_vector

DEFAULT_SOURCE_DB = DATA_DIR / "medclash.rl"

# Cypher queries executed against Neo4j (or a simulated source graph) to extract
# one person's complete cabinet + pharmacological neighborhood.
PULL_QUERIES: dict[str, str] = {
    "persons": (
        "MATCH (p:Person) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN p.name AS name, p.age AS age ORDER BY p.name"
    ),
    "takes": (
        "MATCH (p:Person)-[t:TAKES]->(b:Brand) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN p.name AS person, b.key AS brand_key, b.name AS brand_name, "
        "b.manufacturer AS manufacturer, b.form AS form, b.source AS source, "
        "coalesce(b.popular, 0) AS popular, t.dose AS dose, t.since AS since "
        "ORDER BY p.name, b.key"
    ),
    "contains": (
        "MATCH (p:Person)-[:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN DISTINCT b.key AS brand_key, i.key AS ing_key, i.name AS ing_name, "
        "i.max_daily_mg AS max_daily_mg, i.source AS ing_source, c.mg AS mg "
        "ORDER BY b.key, i.key"
    ),
    "in_class": (
        "MATCH (p:Person)-[:TAKES]->(:Brand)-[:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(dc:DrugClass) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN DISTINCT i.key AS ing_key, dc.name AS drug_class ORDER BY i.key, dc.name"
    ),
    "used_for": (
        "MATCH (p:Person)-[:TAKES]->(:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(dc:DrugClass)"
        "-[:USED_FOR]->(cond:Condition) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN DISTINCT dc.name AS drug_class, cond.name AS condition ORDER BY dc.name, cond.name"
    ),
    "metabolized_by": (
        "MATCH (p:Person)-[:TAKES]->(:Brand)-[:CONTAINS]->(i:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN DISTINCT i.key AS ing_key, e.name AS enzyme, m.role AS role, m.source AS source "
        "ORDER BY i.key, e.name"
    ),
    "interacts_with": (
        "MATCH (p:Person)-[:TAKES]->(:Brand)-[:CONTAINS]->(i1:Ingredient)-[ix:INTERACTS_WITH]->(i2:Ingredient)"
        "<-[:CONTAINS]-(:Brand)<-[:TAKES]-(p) "
        "WHERE $person = '' OR toLower(p.name) = toLower($person) "
        "RETURN DISTINCT i1.key AS src, i2.key AS dst, ix.severity AS severity, "
        "ix.effect AS effect, ix.source AS source ORDER BY src, dst"
    ),
}


def pull_subgraph_from_neo4j(
    uri: str,
    user: str,
    password: str,
    person: str = "",
    database: str | None = None,
) -> dict[str, list[dict[str, Any]]]:
    """Fetch a scoped household subgraph from Neo4j over Bolt."""
    try:
        from neo4j import GraphDatabase  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "The optional `neo4j` Python driver is not installed. Run `pip install neo4j` to pull over Bolt."
        ) from exc

    subgraph: dict[str, list[dict[str, Any]]] = {}
    driver = GraphDatabase.driver(uri, auth=(user, password))
    try:
        driver.verify_connectivity()
        session_kwargs: dict[str, Any] = {"database": database} if database else {}
        with driver.session(**session_kwargs) as session:
            for key, cypher in PULL_QUERIES.items():
                result = session.run(cypher, person=person)
                subgraph[key] = [dict(rec) for rec in result]
    finally:
        driver.close()
    return subgraph


def extract_simulated_subgraph(
    source_rl: Path, person: str = ""
) -> dict[str, list[dict[str, Any]]]:
    """Extract the exact same Bolt-shaped subgraph from a local `.rl` store for offline testing."""
    if not source_rl.exists():
        raise FileNotFoundError(f"Source Relate database not found: {source_rl}")
    subgraph: dict[str, list[dict[str, Any]]] = {}
    conn = relate.connect(str(source_rl), read_only=True)
    try:
        for key, cypher in PULL_QUERIES.items():
            subgraph[key] = [dict(r) for r in conn.execute(cypher, {"person": person})]
    finally:
        conn.close()
    return subgraph


def materialize_into_relate(
    subgraph: dict[str, list[dict[str, Any]]], out_path: Path
) -> dict[str, Any]:
    """Write a pulled Neo4j subgraph into a fresh, self-contained Relate `.rl` database."""
    out_path = out_path.resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.exists():
        out_path.unlink()

    conn = relate.connect(str(out_path))
    conn.autocommit = False
    try:
        # Constraints + 64-dim cosine vector index on Brand(vec)
        conn.execute("CREATE CONSTRAINT brand_key_unique IF NOT EXISTS FOR (b:Brand) REQUIRE b.key IS UNIQUE")
        conn.execute("CREATE CONSTRAINT ingredient_key_unique IF NOT EXISTS FOR (i:Ingredient) REQUIRE i.key IS UNIQUE")
        conn.execute("CREATE CONSTRAINT enzyme_name_unique IF NOT EXISTS FOR (e:Enzyme) REQUIRE e.name IS UNIQUE")
        conn.execute("CREATE CONSTRAINT person_name_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.name IS UNIQUE")
        conn.execute(
            f"CREATE VECTOR INDEX brand_vec IF NOT EXISTS FOR (b:Brand) ON (b.vec) "
            f"OPTIONS {{indexConfig: {{`vector.dimensions`: {DIM}, `vector.similarity_function`: 'cosine'}}}}"
        )

        for row in subgraph.get("persons", []):
            conn.execute(
                "MERGE (p:Person {name: $name}) SET p.age = $age",
                {"name": row["name"], "age": row.get("age")},
            )

        seen_brands: set[str] = set()
        for row in subgraph.get("takes", []):
            bkey = row["brand_key"]
            if bkey not in seen_brands:
                vec = trigram_vector(str(row["brand_name"]), dims=DIM)
                conn.execute(
                    f"MERGE (b:Brand {{key: $key}}) "
                    f"SET b.name = $name, b.manufacturer = $manufacturer, b.form = $form, "
                    f"b.source = $source, b.popular = $popular, "
                    f"b.vec = vector($vec, {DIM}, FLOAT32)",
                    {
                        "key": bkey,
                        "name": row["brand_name"],
                        "manufacturer": row.get("manufacturer") or "",
                        "form": row.get("form") or "",
                        "source": row.get("source") or "",
                        "popular": int(row.get("popular") or 0),
                        "vec": vec,
                    },
                )
                seen_brands.add(bkey)
            conn.execute(
                "MATCH (p:Person {name: $person}), (b:Brand {key: $bkey}) "
                "MERGE (p)-[t:TAKES]->(b) SET t.dose = $dose, t.since = $since",
                {
                    "person": row["person"],
                    "bkey": bkey,
                    "dose": row.get("dose") or "",
                    "since": row.get("since") or "",
                },
            )

        for row in subgraph.get("contains", []):
            conn.execute(
                "MERGE (i:Ingredient {key: $ikey}) "
                "SET i.name = $iname, i.max_daily_mg = $max_mg, i.source = $source",
                {
                    "ikey": row["ing_key"],
                    "iname": row["ing_name"],
                    "max_mg": row.get("max_daily_mg"),
                    "source": row.get("ing_source") or "",
                },
            )
            conn.execute(
                "MATCH (b:Brand {key: $bkey}), (i:Ingredient {key: $ikey}) "
                "MERGE (b)-[c:CONTAINS]->(i) SET c.mg = $mg",
                {"bkey": row["brand_key"], "ikey": row["ing_key"], "mg": row.get("mg")},
            )

        for row in subgraph.get("in_class", []):
            conn.execute("MERGE (dc:DrugClass {name: $dc})", {"dc": row["drug_class"]})
            conn.execute(
                "MATCH (i:Ingredient {key: $ikey}), (dc:DrugClass {name: $dc}) "
                "MERGE (i)-[:IN_CLASS]->(dc)",
                {"ikey": row["ing_key"], "dc": row["drug_class"]},
            )

        for row in subgraph.get("used_for", []):
            conn.execute("MERGE (dc:DrugClass {name: $dc})", {"dc": row["drug_class"]})
            conn.execute("MERGE (c:Condition {name: $cond})", {"cond": row["condition"]})
            conn.execute(
                "MATCH (dc:DrugClass {name: $dc}), (c:Condition {name: $cond}) "
                "MERGE (dc)-[:USED_FOR]->(c)",
                {"dc": row["drug_class"], "cond": row["condition"]},
            )

        for row in subgraph.get("metabolized_by", []):
            conn.execute("MERGE (e:Enzyme {name: $enz})", {"enz": row["enzyme"]})
            conn.execute(
                "MATCH (i:Ingredient {key: $ikey}), (e:Enzyme {name: $enz}) "
                "MERGE (i)-[m:METABOLIZED_BY]->(e) SET m.role = $role, m.source = $source",
                {
                    "ikey": row["ing_key"],
                    "enz": row["enzyme"],
                    "role": row.get("role") or "major",
                    "source": row.get("source") or "",
                },
            )

        for row in subgraph.get("interacts_with", []):
            conn.execute(
                "MATCH (a:Ingredient {key: $src}), (b:Ingredient {key: $dst}) "
                "MERGE (a)-[ix:INTERACTS_WITH]->(b) "
                "SET ix.severity = $sev, ix.effect = $effect, ix.source = $source",
                {
                    "src": row["src"],
                    "dst": row["dst"],
                    "sev": row.get("severity") or "moderate",
                    "effect": row.get("effect") or "",
                    "source": row.get("source") or "",
                },
            )

        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    # Verify counts from a fresh read-only open
    check = relate.connect(str(out_path), read_only=True)
    try:
        node_cnt = next(iter(check.execute("MATCH (n) RETURN count(n) AS cnt")))["cnt"]
        rel_cnt = next(iter(check.execute("MATCH ()-[r]->() RETURN count(r) AS cnt")))["cnt"]
    finally:
        check.close()

    return {
        "out_path": str(out_path),
        "bytes": out_path.stat().st_size,
        "nodes": int(node_cnt),
        "relationships": int(rel_cnt),
        "row_counts": {k: len(v) for k, v in subgraph.items()},
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Pull a scoped MedClash subgraph from Neo4j into a single-file Relate .rl store."
    )
    parser.add_argument("--person", default="", help="Scope pull to one Person (e.g. Grandpa), or empty for all.")
    parser.add_argument("--uri", default=os.environ.get("NEO4J_URI", "bolt://localhost:7687"))
    parser.add_argument("--user", default=os.environ.get("NEO4J_USER", "neo4j"))
    parser.add_argument("--password", default=os.environ.get("NEO4J_PASSWORD", ""))
    parser.add_argument("--database", default=os.environ.get("NEO4J_DATABASE") or None)
    parser.add_argument("--out", type=Path, default=None, help="Output .rl database path.")
    parser.add_argument(
        "--simulate-from",
        type=Path,
        default=None,
        help="Offline mode: extract the subgraph payload from a local .rl file and materialize into --out.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print the pull query plan without connecting to Neo4j or writing a file.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    if args.dry_run:
        plan = {
            "mode": "dry_run",
            "source_uri": args.uri,
            "person_filter": args.person or "(all household members)",
            "queries": list(PULL_QUERIES.keys()),
            "native_cli_equivalent": (
                f"relate pull --from .env --query \"MATCH (p:Person"
                f"{' {name: ' + repr(args.person) + '}' if args.person else ''})"
                f"-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) RETURN p, t, b, c, i\" "
                f"--database {args.out or './pulled.rl'}"
            ),
        }
        print(json.dumps(plan, indent=2))
        return 0

    if args.simulate_from is not None:
        if args.out is None:
            print("Error: --out PATH is required with --simulate-from.", file=sys.stderr)
            return 2
        subgraph = extract_simulated_subgraph(args.simulate_from, person=args.person)
        summary = materialize_into_relate(subgraph, args.out)
        print(json.dumps({"mode": "simulated_pull", "person": args.person or "all", **summary}, indent=2))
        return 0

    if not args.password:
        print(
            "Error: set NEO4J_PASSWORD (or pass --password) to pull from Neo4j, "
            "or use --dry-run / --simulate-from.",
            file=sys.stderr,
        )
        return 2
    if args.out is None:
        print("Error: --out PATH is required when pulling into Relate.", file=sys.stderr)
        return 2

    subgraph = pull_subgraph_from_neo4j(
        uri=args.uri,
        user=args.user,
        password=args.password,
        person=args.person,
        database=args.database,
    )
    summary = materialize_into_relate(subgraph, args.out)
    print(json.dumps({"mode": "pulled_from_neo4j", "source_uri": args.uri, **summary}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
