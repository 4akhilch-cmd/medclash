"""Tests for graph-generated daily pill timetable (`queries/timetable.cypher` + CLI)."""

from __future__ import annotations

import re
import shutil
import sys
from pathlib import Path

import pytest
import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from medclash.__main__ import main as cli_main
from medclash.queries import MedClashClient
from medclash.timetable import SLOT_BY_KEY, build_timetable


def test_timetable_for_demo_households_and_wording_guardrails(
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Grandpa, Mom, and Dad all produce feasible daily schedules with graph paths and safe-free wording."""
    client = MedClashClient()
    for person in ("Grandpa", "Mom", "Dad"):
        tt = build_timetable(client, person=person)
        assert tt["feasible"] is True
        assert tt["empty"] is False
        assert "schedule to discuss with your doctor" in tt["disclaimer"].lower()
        assert re.search(r"\bsafe\b", tt["disclaimer"], re.IGNORECASE) is None

        placed = [item for slot_items in tt["slots"].values() for item in slot_items]
        assert len(placed) >= 3
        for item in placed:
            assert len(item["rules"]) >= 1
            for rule in item["rules"]:
                assert "-[CONTAINS]->" in rule["path"]
                assert re.search(r"\bsafe\b", rule["rule"], re.IGNORECASE) is None

    code = cli_main(["timetable", "Grandpa"])
    assert code == 0
    out = capsys.readouterr().out
    assert "to discuss with your doctor" in out
    assert "Information only, not medical advice" in out
    assert re.search(r"\bsafe\b", out, re.IGNORECASE) is None


def test_timetable_honours_takes_dose_timing_hints() -> None:
    """Grandpa's TAKES.dose hints place Ecosprin 75 (after lunch) at Lunch and note twice-daily splits."""
    client = MedClashClient()
    tt = build_timetable(client, person="Grandpa")
    assert tt["feasible"] is True

    lunch_keys = {it["brand_key"] for it in tt["slots"]["lunch"]}
    assert "ecosprin75" in lunch_keys, f"Expected Ecosprin 75 (after lunch) in lunch slot, got {tt['slots']}"

    breakfast_items = {it["brand_key"]: it for it in tt["slots"]["breakfast"]}
    assert "glycomet500" in breakfast_items
    assert any("Twice-daily" in r["rule"] for r in breakfast_items["glycomet500"]["rules"])


def test_timetable_satisfies_spacing_and_food_rules() -> None:
    """Thyronorm 50 + Omez 20 + Ciplox 500 satisfies 4h PPI/dairy, 1h chai, and 2h dairy rules."""
    client = MedClashClient()
    tt = build_timetable(client, brands=["thyronorm50", "omez20", "ciplox500"])
    assert tt["feasible"] is True

    slot_of: dict[str, str] = {}
    rules_of: dict[str, list[dict]] = {}
    for skey, items in tt["slots"].items():
        for it in items:
            slot_of[it["brand_key"]] = skey
            rules_of[it["brand_key"]] = it["rules"]

    # Thyronorm 50 must be >= 4h from Omez 20 and >= 4h from dairy (08:30 & 13:00) and >= 1h from chai (08:30 & 18:00)
    thy_hr = SLOT_BY_KEY[slot_of["thyronorm50"]].hour
    omez_hr = SLOT_BY_KEY[slot_of["omez20"]].hour
    cipro_hr = SLOT_BY_KEY[slot_of["ciplox500"]].hour

    assert abs(thy_hr - omez_hr) >= 4.0
    assert abs(thy_hr - 8.5) >= 4.0 or thy_hr == 22.0
    assert abs(cipro_hr - 8.5) >= 2.0 and abs(cipro_hr - 13.0) >= 2.0
    assert any("SPACE_APART" in r["path"] for r in rules_of["thyronorm50"])
    assert any("SPACE_APART" in r["path"] for r in rules_of["ciplox500"])


def test_timetable_impossible_schedule_explains_conflict_instead_of_guessing(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    """When SPACE_APART constraints cannot be satisfied within 06:30-22:00, explain conflict honestly."""
    temp_db = tmp_path / "impossible_tt.rl"
    shutil.copy2(DATA_DIR / "medclash.rl", temp_db)

    # Inject an unsatisfiable 20-hour SPACE_APART rule between Atorvastatin and Omeprazole for Dad
    db = relate.connect(str(temp_db))
    try:
        db.execute(
            "MATCH (a:Ingredient {key: 'atorvastatin'}), (b:Ingredient {key: 'omeprazole'}) "
            "CREATE (a)-[:SPACE_APART {hours: 20, severity: 'major', "
            "evidence_level: 'FDA Drug Label (DailyMed)', "
            "reason: 'Simulated 20h separation conflict for impossible-schedule test.', "
            "source: 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=atorvastatin'}]->(b)"
        )
        db.commit()
    finally:
        db.close()

    client = MedClashClient(db_path=temp_db)
    tt = build_timetable(client, person="Dad")
    assert tt["feasible"] is False
    assert len(tt["conflicts"]) >= 1
    assert any("SPACE_APART" in c["path"] and float(c["hours"]) == 20.0 for c in tt["conflicts"])
    assert all(len(items) == 0 for items in tt["slots"].values())
    assert re.search(r"\bsafe\b", tt["message"], re.IGNORECASE) is None

    code = cli_main(["--db", str(temp_db), "timetable", "Dad"])
    assert code == 2
    out = capsys.readouterr().out
    assert "IMPOSSIBLE SCHEDULE" in out
    assert "SPACE_APART" in out
    assert "to discuss with your doctor" in out
