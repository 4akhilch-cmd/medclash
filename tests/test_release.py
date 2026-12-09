"""Verification tests for the reusable open dataset release under `data/release/` and `data/DATASHEET.md`."""

from __future__ import annotations

import csv
import hashlib
import json
import re
from pathlib import Path

import relate

from medclash.queries import DISCLAIMER

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CURATED_DIR = DATA_DIR / "curated"
RELEASE_DIR = DATA_DIR / "release"
RELEASE_CSV_DIR = RELEASE_DIR / "csv"

SAFE_WORD_RE = re.compile(r"\bsafe\b", re.IGNORECASE)


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def test_release_manifest_checksums_and_csv_counts() -> None:
    """Verify every release file exists, matches manifest SHA-256, and CSVs match data/curated/."""
    manifest_path = RELEASE_DIR / "manifest.json"
    assert manifest_path.exists()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    expected_stats = json.loads((DATA_DIR / "export" / "stats.json").read_text(encoding="utf-8"))

    assert manifest["graph_counts"] == expected_stats
    assert DISCLAIMER in manifest["disclaimer"]

    for fname, meta in manifest["artifacts"].items():
        fpath = RELEASE_DIR / fname
        assert fpath.exists(), f"Missing release artifact: {fpath}"
        assert fpath.stat().st_size == meta["bytes"]
        assert _sha256(fpath) == meta["sha256"]

    curated_csvs = sorted(CURATED_DIR.glob("*.csv"))
    assert len(curated_csvs) >= 11
    for src in curated_csvs:
        dst = RELEASE_CSV_DIR / src.name
        assert dst.exists(), f"Missing release CSV: {dst}"
        with src.open(encoding="utf-8", newline="") as f1, dst.open(encoding="utf-8", newline="") as f2:
            src_rows = sum(1 for _ in csv.DictReader(f1))
            dst_rows = sum(1 for _ in csv.DictReader(f2))
        assert dst_rows == src_rows
        assert manifest["csv_files"][src.name]["rows"] == dst_rows
        assert _sha256(dst) == manifest["csv_files"][src.name]["sha256"]


def test_release_rl_loads_and_matches_counts() -> None:
    """Load data/release/medclash-india-graph.rl and verify exact node/rel/label counts + Graph Type."""
    expected = json.loads((DATA_DIR / "export" / "stats.json").read_text(encoding="utf-8"))
    db = relate.connect(str(RELEASE_DIR / "medclash-india-graph.rl"), read_only=True)
    try:
        nodes = int(next(iter(db.execute("MATCH (n) RETURN count(n) AS c")))["c"])
        rels = int(next(iter(db.execute("MATCH ()-[r]->() RETURN count(r) AS c")))["c"])
        assert nodes == expected["nodes"]
        assert rels == expected["relationships"]

        for label, exp_count in expected["labels"].items():
            actual = int(next(iter(db.execute(f"MATCH (n:{label}) RETURN count(n) AS c")))["c"])
            assert actual == exp_count, f"Label {label} mismatch: {actual} != {exp_count}"

        gt_rows = list(db.execute("SHOW CURRENT GRAPH TYPE"))
        assert len(gt_rows) == 1
        assert "Brand" in str(gt_rows[0]["specification"])
        assert "INTERACTS_WITH" in str(gt_rows[0]["specification"])
    finally:
        db.close()


def test_release_cypher_export_rebuilds_cleanly() -> None:
    """Load data/release/medclash-india-graph.cypher into an in-memory Relate DB and verify counts."""
    expected = json.loads((DATA_DIR / "export" / "stats.json").read_text(encoding="utf-8"))
    cypher_path = RELEASE_DIR / "medclash-india-graph.cypher"
    db = relate.connect(":memory:")
    try:
        for line in cypher_path.read_text(encoding="utf-8").splitlines():
            stmt = line.strip().rstrip(";")
            if stmt and not stmt.startswith("//"):
                db.execute(stmt)
        nodes = int(next(iter(db.execute("MATCH (n) RETURN count(n) AS c")))["c"])
        rels = int(next(iter(db.execute("MATCH ()-[r]->() RETURN count(r) AS c")))["c"])
        assert nodes == expected["nodes"]
        assert rels == expected["relationships"]
    finally:
        db.close()


def test_release_docs_and_datasheet_guardrails() -> None:
    """Verify DATASHEET.md, SCHEMA.md, and release README.md include disclaimer and never say 'safe'."""
    for doc_path in (
        DATA_DIR / "DATASHEET.md",
        RELEASE_DIR / "SCHEMA.md",
        RELEASE_DIR / "README.md",
    ):
        assert doc_path.exists(), f"Missing doc: {doc_path}"
        text = doc_path.read_text(encoding="utf-8")
        assert DISCLAIMER in text, f"Missing disclaimer in {doc_path}"
        assert SAFE_WORD_RE.search(text) is None, f'Forbidden word "safe" in {doc_path}'
    assert "```mermaid" in (RELEASE_DIR / "SCHEMA.md").read_text(encoding="utf-8")
