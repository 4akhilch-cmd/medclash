"""Tests for Relate 1.6.0 showcase features: declarative Graph Type schema + db.classify() read-only gate."""

from __future__ import annotations

import shutil
from pathlib import Path

import pytest
import relate

from medclash.queries import MedClashClient, load_query
from medclash.trigram import trigram_vector

REPO_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = REPO_ROOT / "data" / "medclash.rl"
QUERIES_DIR = REPO_ROOT / "queries"


def test_declarative_graph_type_persisted_and_enforced(tmp_path: Path) -> None:
    """Verify SHOW CURRENT GRAPH TYPE persists in medclash.rl and enforces NOT NULL + endpoint rules."""
    db = relate.connect(str(DB_PATH), read_only=True)
    try:
        rows = list(db.execute("SHOW CURRENT GRAPH TYPE"))
        assert len(rows) == 1
        spec = str(rows[0]["specification"])
        for token in (
            "Brand",
            "Ingredient",
            "Enzyme",
            "Food",
            "DrugClass",
            "Condition",
            "Person",
            "INTERACTS_WITH",
            "SPACE_APART",
            "evidence_level",
            "source",
            "NOT NULL",
        ):
            assert token in spec, f"Expected {token!r} in SHOW CURRENT GRAPH TYPE specification"
    finally:
        db.close()

    # Copy to a writable temp DB and prove Relate 1.6.0 rejects schema-violating writes
    copy_path = tmp_path / "medclash_copy.rl"
    shutil.copyfile(DB_PATH, copy_path)
    wdb = relate.connect(str(copy_path))
    try:
        # 1. Missing required NOT NULL property `name` on Brand
        with pytest.raises(relate.IntegrityError):
            list(wdb.execute("CREATE (:Brand {key: 'broken_brand_no_name'})"))

        # 2. Missing required `evidence_level` and `source` on INTERACTS_WITH
        with pytest.raises(relate.IntegrityError):
            list(
                wdb.execute(
                    "MATCH (a:Ingredient {key: 'warfarin'}), (b:Ingredient {key: 'paracetamol'}) "
                    "CREATE (a)-[:INTERACTS_WITH {severity: 'minor'}]->(b)"
                )
            )

        # 3. Wrong endpoint label on USED_FOR (Brand -> Condition instead of DrugClass -> Condition)
        with pytest.raises(relate.IntegrityError):
            list(
                wdb.execute(
                    "MATCH (b:Brand {key: 'dolo650'}), (c:Condition) "
                    "WITH b, c LIMIT 1 CREATE (b)-[:USED_FOR]->(c)"
                )
            )
    finally:
        wdb.close()


def test_all_named_queries_classify_as_read_only() -> None:
    """Verify every shared Cypher query in queries/*.cypher classifies as query_type == 'r'."""
    sample_params = {
        "brands": ["dolo650", "sinarest"],
        "foods": ["grapefruitjuice"],
        "person": "Grandpa",
        "flagged_brand": "dolo650",
        "query": "dolo",
        "vec": trigram_vector("dolo"),
        "limit": 5,
    }
    db = relate.connect(str(DB_PATH), read_only=True)
    try:
        query_files = sorted(QUERIES_DIR.glob("*.cypher"))
        assert len(query_files) >= 12
        for qfile in query_files:
            cypher = load_query(qfile.stem, QUERIES_DIR)
            summary = db.classify(cypher, sample_params)
            assert summary.query_type == "r", (
                f"{qfile.name} classified as {summary.query_type!r}, expected 'r'"
            )
    finally:
        db.close()


@pytest.mark.parametrize(
    "write_cypher",
    [
        "CREATE (:Brand {key: 'evil', name: 'Evil', country: 'in'})",
        "INSERT (:Brand {key: 'evil_gql', name: 'EvilGQL', country: 'in'})",
        "MERGE (:Person {name: 'Intruder'})",
        "MATCH (b:Brand {key: 'dolo650'}) SET b.name = 'Hacked'",
        "MATCH (p:Person {name: 'Grandpa'}) DETACH DELETE p",
        "PROFILE CREATE (:Brand {key: 'evil2', name: 'Evil2', country: 'in'})",
        "DROP CONSTRAINT brand_key_unique IF EXISTS",
    ],
)
def test_read_only_safety_gate_rejects_write_and_schema_queries(write_cypher: str) -> None:
    """Prove MedClashClient.execute_read_only() rejects write/schema/GQL INSERT Cypher via db.classify()."""
    client = MedClashClient(DB_PATH)
    with pytest.raises(PermissionError, match="Read-only safety gate rejected"):
        client.execute_read_only(write_cypher)


def test_person_name_index_has_no_missing_index_notification() -> None:
    """Verify (:Person {name}) is indexed and household_cabinet emits zero MissingIndex notifications."""
    db = relate.connect(str(DB_PATH), read_only=True)
    try:
        cypher = load_query("household_cabinet", QUERIES_DIR)
        summary = db.classify(cypher, {"person": "Grandpa"})
        assert summary.query_type == "r"
        notifs = [str(n) for n in (getattr(summary, "notifications", None) or [])]
        assert not any("MissingIndex" in n for n in notifs), f"Unexpected MissingIndex: {notifs}"
    finally:
        db.close()
