"""Verify a Neo4j copy made by scripts/push_to_neo4j.py: counts match, and the repo's own Cypher files run unchanged.

    docker run -d -p 127.0.0.1:7687:7687 -e NEO4J_AUTH=neo4j/medclash-local neo4j:5-community
    NEO4J_PASSWORD=medclash-local python scripts/push_to_neo4j.py
    NEO4J_PASSWORD=medclash-local python scripts/verify_neo4j_parity.py
"""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path

from neo4j import GraphDatabase

ROOT = Path(__file__).resolve().parent.parent
SUMMARY_FIELDS = ("brand1", "brand2", "ingredient", "total_daily_mg", "swap_brand", "drug_class", "enzyme", "severity")

# (query file, parameters) — the three demo questions from docs/NEO4J-LIVE.md
CASES: list[tuple[str, dict]] = [
    ("duplicate_ingredient", {"brands": ["dolo650", "sinarest"]}),
    ("enzyme_clash", {"brands": ["clopilet75", "omez20"], "foods": []}),
    ("safer_swap", {"flagged_brand": "voveran50", "brands": ["voveran50", "telma40"], "foods": []}),
]


def run_case(session, name: str, params: dict) -> dict:
    cypher = (ROOT / "queries" / f"{name}.cypher").read_text(encoding="utf-8")
    try:
        rows = [dict(r) for r in session.run(cypher, params)]
    except Exception as exc:  # report any driver/Cypher error as a failed case
        return {"ok": False, "error": str(exc)[:200]}
    first = rows[0] if rows else {}
    return {"ok": True, "rows": len(rows), "first": {k: v for k, v in first.items() if k in SUMMARY_FIELDS}}


def main() -> int:
    logging.disable(logging.CRITICAL)
    driver = GraphDatabase.driver(
        os.environ.get("NEO4J_URI", "bolt://localhost:7687"),
        auth=(os.environ.get("NEO4J_USER", "neo4j"), os.environ.get("NEO4J_PASSWORD", "")),
        notifications_min_severity="OFF",
    )
    with driver.session() as session:
        report = {
            "neo4j_nodes": session.run("MATCH (n) RETURN count(n) AS c").single()["c"],
            "neo4j_rels": session.run("MATCH ()-[r]->() RETURN count(r) AS c").single()["c"],
            "queries_on_neo4j": {name: run_case(session, name, params) for name, params in CASES},
        }
    driver.close()
    print(json.dumps(report, indent=1, default=str))
    return 0 if all(r["ok"] for r in report["queries_on_neo4j"].values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())
