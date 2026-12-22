"""Dose scoping & JS/Python parity tests for duplicate_ingredient."""

from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))
if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from medclash.queries import MedClashClient

from agent.ask import answer_offline
from agent.tools import MedClashTools


@pytest.fixture(scope="module")
def in_client() -> MedClashClient:
    return MedClashClient(country="in")


@pytest.fixture(scope="module")
def us_client() -> MedClashClient:
    return MedClashClient(country="us")


def _get_dup(clashes: list[dict]) -> dict:
    dups = [c for c in clashes if c.get("clash_type") == "duplicate_ingredient"]
    assert len(dups) == 1, f"Expected 1 duplicate_ingredient clash, got {dups}"
    return dups[0]


def test_india_custom_cabinet_does_not_borrow_mom_doses(in_client: MedClashClient) -> None:
    res = in_client.check_cabinet(["dolo650", "sinarest"], [])
    dup = _get_dup(res["clashes"])
    assert dup["total_daily_mg"] is None
    assert dup["exceeds_max_daily"] is False
    assert dup["max_daily_mg"] == 4000
    explain = str(dup["explain"])
    assert "daily total is unknown" in explain.lower()
    assert "no dose" in explain.lower()
    assert "4000" in explain
    assert "4100" not in explain
    assert re.search(r"\bsafe\b", explain, re.IGNORECASE) is None


def test_us_custom_cabinet_does_not_borrow_mom_doses(us_client: MedClashClient) -> None:
    res = us_client.check_cabinet(["tylenolextrastrength500", "nyquilseverecoldflu"], [])
    dup = _get_dup(res["clashes"])
    assert dup["total_daily_mg"] is None
    assert dup["exceeds_max_daily"] is False
    assert dup["max_daily_mg"] == 4000
    explain = str(dup["explain"])
    assert "daily total is unknown" in explain.lower()
    assert "no dose" in explain.lower()
    assert "4000" in explain
    assert "4300" not in explain
    assert re.search(r"\bsafe\b", explain, re.IGNORECASE) is None


def test_other_person_does_not_borrow_mom_doses(in_client: MedClashClient) -> None:
    res = in_client.check_cabinet(["dolo650", "sinarest"], [], person="Grandpa")
    dup = _get_dup(res["clashes"])
    assert dup["total_daily_mg"] is None
    assert dup["exceeds_max_daily"] is False
    assert "daily total is unknown" in str(dup["explain"]).lower()


def test_partial_stored_doses_stays_unknown(in_client: MedClashClient) -> None:
    # Mom has stored doses for Dolo 650 (4/day), but NOT for Crocin Cold & Flu
    res = in_client.check_cabinet(["dolo650", "crocincoldandflu"], [], person="Mom")
    dup = _get_dup(res["clashes"])
    assert dup["total_daily_mg"] is None
    assert dup["exceeds_max_daily"] is False
    assert "daily total is unknown" in str(dup["explain"]).lower()
    assert "4000" in str(dup["explain"])


def test_preset_households_unchanged(
    in_client: MedClashClient, us_client: MedClashClient
) -> None:
    in_mom = in_client.check_cabinet(["dolo650", "sinarest", "pan40"], [], person="Mom")
    in_dup = _get_dup(in_mom["clashes"])
    assert in_dup["total_daily_mg"] == 4100
    assert in_dup["max_daily_mg"] == 4000
    assert in_dup["exceeds_max_daily"] is True
    assert "4100" in str(in_dup["explain"])

    us_mom = us_client.check_cabinet(
        ["tylenolextrastrength500", "nyquilseverecoldflu"], [], person="Mom"
    )
    us_dup = _get_dup(us_mom["clashes"])
    assert us_dup["total_daily_mg"] == 4300
    assert us_dup["max_daily_mg"] == 4000
    assert us_dup["exceeds_max_daily"] is True
    assert "4300" in str(us_dup["explain"])


def test_agent_tools_and_ask_respect_person_for_doses() -> None:
    with MedClashTools() as tools:
        custom = tools.check_cabinet(["dolo650", "sinarest"], [])
        custom_dup = _get_dup(custom["clashes"])
        assert custom_dup["total_daily_mg"] is None

        mom = tools.check_cabinet(["dolo650", "sinarest", "pan40"], [], person="Mom")
        mom_dup = _get_dup(mom["clashes"])
        assert mom_dup["total_daily_mg"] == 4100

        ask_custom = answer_offline("Can I take Dolo 650 and Sinarest together?", tools)
        assert ask_custom["verdict"] == "CLASH_FOUND"
        assert _get_dup(ask_custom["clashes"])["total_daily_mg"] is None
        assert "unknown" in ask_custom["text"].lower()
        assert "4100" not in ask_custom["text"]

        ask_mom = answer_offline("Check Mom's medicines", tools)
        assert ask_mom["verdict"] == "CLASH_FOUND"
        assert _get_dup(ask_mom["clashes"])["total_daily_mg"] == 4100
        assert "4100" in ask_mom["text"]
