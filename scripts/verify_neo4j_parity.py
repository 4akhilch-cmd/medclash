# Verify a live Neo4j copy pushed by scripts/push_to_neo4j.py: counts + the repo's own Cypher files run unchanged on Neo4j.
# Usage: docker run -d -p 127.0.0.1:7687:7687 -e NEO4J_AUTH=neo4j/medclash-local neo4j:5-community
#        NEO4J_PASSWORD=medclash-local python scripts/push_to_neo4j.py && python scripts/verify_neo4j_parity.py .
import sys, json, pathlib, logging; logging.disable(logging.CRITICAL)
from neo4j import GraphDatabase
root = pathlib.Path(sys.argv[1])
drv = GraphDatabase.driver("bolt://localhost:7687", auth=("neo4j", "medclash-local"), notifications_min_severity="OFF")
out = {}
with drv.session() as s:
    out["neo4j_nodes"] = s.run("MATCH (n) RETURN count(n) AS c").single()["c"]
    out["neo4j_rels"] = s.run("MATCH ()-[r]->() RETURN count(r) AS c").single()["c"]
    res = {}
    for q, p in [("duplicate_ingredient", {"brands": ["dolo650", "sinarest"]}),
                 ("enzyme_clash", {"brands": ["clopilet75", "omez20"], "foods": []}),
                 ("safer_swap", {"flagged_brand": "voveran50", "brands": ["voveran50", "telma40"], "foods": []})]:
        cy = (root / "queries" / f"{q}.cypher").read_text(encoding="utf-8")
        try:
            rows = [dict(r) for r in s.run(cy, p)]
            res[q] = {"ok": True, "rows": len(rows), "first": {k: v for k, v in (rows[0] if rows else {}).items() if k in ("brand1","brand2","ingredient","total_daily_mg","swap_brand","drug_class","enzyme","severity")}}
        except Exception as e:
            res[q] = {"ok": False, "error": str(e)[:200]}
    out["queries_on_neo4j"] = res

print(json.dumps(out, indent=1, default=str))
