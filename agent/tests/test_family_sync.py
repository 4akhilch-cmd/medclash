"""Tests for concurrent transactional family sync (`scripts/family_sync.py`), TOON encoding,
and MCP configuration validity.
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.ask import answer_offline, answer_with_gemini, build_evidence_payload
from agent.fixture.build_fixture import build_fixture
from agent.tools import FIXTURE_QUERIES_DIR, MedClashTools
from agent.toon import compare_json_vs_toon, format_evidence_toon
from scripts.family_sync import SyncOperation, run_concurrent_family_sync


def test_concurrent_family_sync_zero_lost_updates_and_rollback_isolation(tmp_path: Path) -> None:
    db_path = tmp_path / "household_sync.rl"
    build_fixture(db_path)

    # Use brands guaranteed to exist in fixture DB
    priya_ops = [
        SyncOperation(caregiver="Priya", person="Mom", brand_key="crocincold&flu", dose="1 tab SOS"),
        SyncOperation(caregiver="Priya", person="Grandpa", brand_key="dolo650", dose="650 mg PRN"),
    ]
    rohan_ops = [
        SyncOperation(caregiver="Rohan", person="Mom", brand_key="brufen400", dose="400 mg PRN"),
        SyncOperation(caregiver="Rohan", person="Dad", brand_key="pan40", dose="40 mg"),
    ]

    result = run_concurrent_family_sync(db_path, priya_ops=priya_ops, rohan_ops=rohan_ops)

    assert result["status"] == "PASS"
    assert result["zero_lost_updates"] is True
    assert result["rollback_isolated"] is True
    assert len(result["verified_edges"]) == 4
    pairs = {(e["person"], e["brand_key"], e["updated_by"]) for e in result["verified_edges"]}
    assert ("Mom", "crocincold&flu", "Priya") in pairs
    assert ("Grandpa", "dolo650", "Priya") in pairs
    assert ("Mom", "brufen400", "Rohan") in pairs
    assert ("Dad", "pan40", "Rohan") in pairs


def test_concurrent_family_sync_main_db_copy(tmp_path: Path) -> None:
    main_db = REPO_ROOT / "data" / "medclash.rl"
    if not main_db.exists():
        pytest.skip("data/medclash.rl not present")
    copy_db = tmp_path / "medclash_copy.rl"
    shutil.copy2(main_db, copy_db)

    result = run_concurrent_family_sync(copy_db)
    assert result["status"] == "PASS"
    assert result["zero_lost_updates"] is True
    assert result["rollback_isolated"] is True


def test_toon_output_and_token_savings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = tmp_path / "toon_test.rl"
    build_fixture(db_path)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    with MedClashTools(db_path=db_path, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        res = answer_with_gemini("Can Grandpa take Brufen for knee pain?", tools, context_format="toon")

    assert res["context_format"] == "toon"
    stats = res["context_stats"]
    assert stats["toon_tokens"] < stats["json_pretty_tokens"]
    assert stats["token_savings_vs_pretty_pct"] > 20.0

    toon_text = format_evidence_toon(build_evidence_payload(res))
    assert "clashes[" in toon_text
    assert "swaps[" in toon_text
    assert "Brufen 400" in toon_text


def test_mcp_client_configs_are_valid_json() -> None:
    mcp_dir = REPO_ROOT / "agent" / "mcp"
    for cfg_name in ("antigravity.mcp.json", "vscode.mcp.json", "cursor.mcp.json"):
        cfg_path = mcp_dir / cfg_name
        assert cfg_path.exists(), f"Missing MCP config: {cfg_path}"
        data = json.loads(cfg_path.read_text(encoding="utf-8"))
        servers = data.get("mcpServers") or data.get("servers")
        server = servers["medclash-relate"]
        assert server["command"] == "relate"
        assert "serve" in server["args"]
        assert "--mcp" in server["args"]
        assert "--safe" in server["args"]


def test_pull_from_neo4j_simulated_subgraph_roundtrip(tmp_path: Path) -> None:
    from scripts.pull_from_neo4j import extract_simulated_subgraph, materialize_into_relate

    src_db = tmp_path / "src.rl"
    build_fixture(src_db)
    out_db = tmp_path / "grandpa_pulled.rl"

    subgraph = extract_simulated_subgraph(src_db, person="Grandpa")
    summary = materialize_into_relate(subgraph, out_db)

    assert out_db.exists()
    assert summary["nodes"] > 0
    assert summary["relationships"] > 0
    assert summary["row_counts"]["persons"] == 1
    assert summary["row_counts"]["takes"] >= 3


def test_push_to_neo4j_exports_all_nodes_and_relationships() -> None:
    from scripts.push_to_neo4j import extract_from_relate

    main_db = REPO_ROOT / "data" / "medclash.rl"
    stats_path = REPO_ROOT / "data" / "export" / "stats.json"
    if not main_db.exists() or not stats_path.exists():
        pytest.skip("data/medclash.rl or stats.json not present")

    stats = json.loads(stats_path.read_text(encoding="utf-8"))
    payload = extract_from_relate(main_db)
    summary = payload["summary"]

    assert summary["total_nodes"] == stats["nodes"]
    assert summary["total_relationships"] == stats["relationships"]
    rel_counts = summary["relationship_counts"]
    assert rel_counts["INTERACTS_WITH_FOOD"] > 0
    assert rel_counts["SPACE_APART_DRUG"] > 0
    assert rel_counts["SPACE_APART_FOOD"] > 0


