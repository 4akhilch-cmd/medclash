"""Tests for (:CheckRun) provenance persistence and audit query."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.ask import main as ask_main
from agent.fixture.build_fixture import build_fixture
from agent.tools import FIXTURE_QUERIES_DIR, MedClashTools


def test_checkrun_provenance_persists_and_audits_across_connections(tmp_path: Path) -> None:
    db_path = tmp_path / "provenance.rl"
    build_fixture(db_path)

    with MedClashTools(db_path=db_path, queries_dir=FIXTURE_QUERIES_DIR) as tools1:
        rec = tools1.log_check_run(
            question="Can Grandpa take Brufen for knee pain?",
            verdict="CLASH_FOUND",
            person="Grandpa",
            brand_keys=["brufen400"],
            rules_fired=["same_class", "direct_interaction"],
            paths=[
                "Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Aspirin <-[CONTAINS]- Ecosprin 75"
            ],
        )
        assert rec["run_id"].startswith("chk-")
        assert rec["clash_count"] == 1

    # Fresh connection audits the persisted (:CheckRun) node and its (:Person) / (:Brand) edges
    with MedClashTools(db_path=db_path, queries_dir=FIXTURE_QUERIES_DIR) as tools2:
        runs = tools2.audit_check_runs(limit=10)
        assert len(runs) == 1
        r = runs[0]
        assert r["run_id"] == rec["run_id"]
        assert r["question"] == "Can Grandpa take Brufen for knee pain?"
        assert r["verdict"] == "CLASH_FOUND"
        assert r["person"] == "Grandpa"
        assert "Brufen 400" in r["brands"]
        assert set(r["rules_fired"]) == {"same_class", "direct_interaction"}
        assert len(r["paths"]) == 1


def test_ask_cli_log_and_audit_end_to_end(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    db_path = tmp_path / "cli_provenance.rl"
    build_fixture(db_path)

    rc1 = ask_main(
        [
            "--db",
            str(db_path),
            "--queries-dir",
            str(FIXTURE_QUERIES_DIR),
            "--log",
            "Can Grandpa take Brufen for knee pain?",
        ]
    )
    assert rc1 == 0
    _ = capsys.readouterr()

    rc2 = ask_main(
        [
            "--db",
            str(db_path),
            "--queries-dir",
            str(FIXTURE_QUERIES_DIR),
            "--audit",
            "--json",
        ]
    )
    assert rc2 == 0
    audit_rows = json.loads(capsys.readouterr().out)
    assert len(audit_rows) == 1
    assert audit_rows[0]["person"] == "Grandpa"
    assert audit_rows[0]["verdict"] == "CLASH_FOUND"
    assert "Brufen 400" in audit_rows[0]["brands"]
    assert len(audit_rows[0]["paths"]) >= 1


def test_export_household_vault_writes_wikilinks(tmp_path: Path) -> None:
    from scripts.export_vault import export_household_vault

    db_path = tmp_path / "vault_src.rl"
    build_fixture(db_path)
    vault_dir = tmp_path / "family_vault"

    summary = export_household_vault(db_path, vault_dir, person="Grandpa")
    assert summary["people"] == 1
    assert summary["brands"] >= 3
    assert summary["markdown_files"] >= 5

    grandpa_md = (vault_dir / "People" / "Grandpa.md").read_text(encoding="utf-8")
    assert "[[Ecosprin 75]]" in grandpa_md
    assert "[[Aspirin]]" in grandpa_md
    assert "Information only, not medical advice" in grandpa_md

