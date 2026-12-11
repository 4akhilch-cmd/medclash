"""Package the reusable MedClash India Graph open dataset under `data/release/`.

Copies `data/medclash.rl` -> `data/release/medclash-india-graph.rl`,
`data/export/medclash.cypher` -> `data/release/medclash-india-graph.cypher`,
all curated CSVs -> `data/release/csv/*.csv`, and writes `data/release/manifest.json`
with exact counts and SHA-256 checksums.
"""

from __future__ import annotations

import csv
import hashlib
import json
import shutil
from pathlib import Path

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CURATED_DIR = DATA_DIR / "curated"
EXPORT_DIR = DATA_DIR / "export"
RELEASE_DIR = DATA_DIR / "release"
RELEASE_CSV_DIR = RELEASE_DIR / "csv"


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def package_release() -> dict:
    RELEASE_CSV_DIR.mkdir(parents=True, exist_ok=True)

    rl_src = DATA_DIR / "medclash.rl"
    rl_dst = RELEASE_DIR / "medclash-india-graph.rl"
    shutil.copyfile(rl_src, rl_dst)

    cypher_src = EXPORT_DIR / "medclash.cypher"
    cypher_dst = RELEASE_DIR / "medclash-india-graph.cypher"
    # Always ship LF line endings so size and SHA-256 match on every OS.
    cypher_dst.write_bytes(cypher_src.read_bytes().replace(b"\r\n", b"\n"))

    csv_files: dict[str, dict] = {}
    for csv_src in sorted(CURATED_DIR.glob("*.csv")):
        csv_dst = RELEASE_CSV_DIR / csv_src.name
        csv_dst.write_bytes(csv_src.read_bytes().replace(b"\r\n", b"\n"))
        with csv_dst.open(encoding="utf-8", newline="") as f:
            row_count = sum(1 for _ in csv.DictReader(f))
        csv_files[csv_src.name] = {
            "rows": row_count,
            "bytes": csv_dst.stat().st_size,
            "sha256": _sha256(csv_dst),
        }

    stats = json.loads((EXPORT_DIR / "stats.json").read_text(encoding="utf-8"))

    # Double-check live counts directly from the packaged .rl file
    db = relate.connect(str(rl_dst), read_only=True)
    try:
        live_nodes = int(next(iter(db.execute("MATCH (n) RETURN count(n) AS c")))["c"])
        live_rels = int(next(iter(db.execute("MATCH ()-[r]->() RETURN count(r) AS c")))["c"])
    finally:
        db.close()

    assert live_nodes == stats["nodes"], f"Node mismatch: {live_nodes} != {stats['nodes']}"
    assert live_rels == stats["relationships"], f"Rel mismatch: {live_rels} != {stats['relationships']}"

    manifest = {
        "name": "medclash-india-graph",
        "version": "1.0.0",
        "license": "MIT (code) / CC-BY-4.0 (curated dataset); regulatory label facts from US FDA / DailyMed public domain and EMA / UK EMC public SmPCs",
        "relate_db_version": getattr(relate, "__version__", "1.6.0"),
        "disclaimer": "Information only, not medical advice. Check with your doctor or pharmacist.",
        "graph_counts": stats,
        "artifacts": {
            "medclash-india-graph.rl": {
                "bytes": rl_dst.stat().st_size,
                "sha256": _sha256(rl_dst),
            },
            "medclash-india-graph.cypher": {
                "bytes": cypher_dst.stat().st_size,
                "sha256": _sha256(cypher_dst),
            },
        },
        "csv_files": csv_files,
    }
    (RELEASE_DIR / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    return manifest


if __name__ == "__main__":
    m = package_release()
    print(json.dumps(m["graph_counts"], indent=2))
