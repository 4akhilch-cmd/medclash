"""Safety rules: strict name matching, "not checked" for unknown names, swap refusal, no "safe" wording."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "data"))
sys.path.insert(0, str(ROOT))

from medclash.name_match import is_confident_match, pick_brand
from medclash.queries import MedClashClient
from medclash.safety import SWAP_REFUSAL_MESSAGE, unknown_medicine_text

from agent.tools import MedClashTools
from agent.wording import neutralize_safety_claims


@pytest.fixture(scope="module")
def india() -> MedClashClient:
    return MedClashClient(country="in")


@pytest.fixture(scope="module")
def us() -> MedClashClient:
    return MedClashClient(country="us")


@pytest.mark.parametrize(
    ("typed", "key"),
    [("Dolo 650", "dolo650"), ("Sinarast", "sinarest"), ("Dolo", "dolo650"), ("Eliquis 5mg", "eliquis5mg"), ("Pan 40", "pan40")],
)
def test_typos_and_plain_names_resolve(india: MedClashClient, typed: str, key: str) -> None:
    assert india.resolve_brand_key(typed) == key


@pytest.mark.parametrize("typed", ["Zzzfoo", "random words here", "Metformin SR 1000", "Paracetamol 500", "Dolo 50"])
def test_unknown_or_wrong_strength_never_becomes_another_medicine(india: MedClashClient, typed: str) -> None:
    assert india.resolve_brand_key(typed) is None


def test_bare_family_name_is_ambiguous_with_choices(us: MedClashClient) -> None:
    key, choices = us.resolve_brand("Tylenol")
    assert key is None
    assert "Tylenol Extra Strength 500" in choices


def test_plain_product_beats_pm_variant(us: MedClashClient) -> None:
    assert us.resolve_brand_key("Tylenol Extra Strength") == "tylenolextrastrength500"
    assert us.resolve_brand_key("Advil") == "advil200"


def test_numbers_match_whole() -> None:
    assert is_confident_match("Dolo 650", "dolo650", "Dolo 650")
    assert not is_confident_match("Dolo 50", "dolo650", "Dolo 650")
    assert not is_confident_match("Augmentin 625", "augmentinxr1000625", "Augmentin XR 1000/62.5")


def test_pick_brand_without_hits_is_unknown() -> None:
    assert pick_brand("Zzzfoo", []) == (None, [])


def test_unknown_messages_never_say_no_clash() -> None:
    unknown = unknown_medicine_text("Paracetamol 500", likely_ingredient="Paracetamol")
    ambiguous = unknown_medicine_text("Calpol", choices=["Calpol 500", "Calpol 650"])
    assert "not checked" in unknown and "Paracetamol" in unknown
    assert "more than one product" in ambiguous and "Calpol 650" in ambiguous
    assert "no clash" not in (unknown + ambiguous).lower()


def test_likely_ingredient_from_name(india: MedClashClient) -> None:
    assert india.likely_ingredient("Paracetamol 500 generic") == "Paracetamol"
    assert india.likely_ingredient("Zzzfoo") is None


def test_anticoagulant_with_nsaid_is_major_and_swaps_are_refused(india: MedClashClient) -> None:
    result = india.check_cabinet(["eliquis5mg", "brufen400"], [])
    assert any(c.get("severity") == "major" for c in result["clashes"])
    assert result["swaps"] == {}
    assert result["swap_refusal"]["message"] == SWAP_REFUSAL_MESSAGE
    assert "Apixaban" in result["swap_refusal"]["triggers"]


def test_ace_or_arb_with_diuretic_refuses_swaps(india: MedClashClient) -> None:
    refusal = india.swap_refusal(["cresarh", "brufen400"])
    assert refusal is not None
    assert "an ACE inhibitor or ARB together with a diuretic" in refusal["reasons"]


def test_ordinary_cabinet_still_gets_swaps(india: MedClashClient) -> None:
    result = india.check_cabinet(["dolo650", "sinarest"], [])
    assert result["swap_refusal"] is None
    assert result["swaps"]


def test_agent_tools_refuse_swaps_in_high_risk_cabinet() -> None:
    check = MedClashTools().check_cabinet(["eliquis5mg", "brufen400"])
    assert check["clashes"]
    assert check["swaps"] == {}
    assert check["swap_refusal"] is not None


@pytest.mark.parametrize(
    "text",
    [
        "Calpol is completely safe to take with Telma.",
        "A safer option is Calpol.",
        "I recommend you take Calpol instead.",
        "यह दवा पूरी तरह सुरक्षित है",
        "ఈ మందు సురక్షితం",
    ],
)
def test_model_output_never_calls_a_medicine_safe(text: str) -> None:
    out = neutralize_safety_claims(text)
    assert "safe" not in out.lower()
    assert "recommend you take" not in out.lower()
    assert "सुरक्षित" not in out
    assert "సురక్షిత" not in out


NSAID_BRANDS = "MATCH (b:Brand)-[:CONTAINS]->(:Ingredient)-[:IN_CLASS]->(:DrugClass {name: 'NSAID'}) RETURN DISTINCT b.key AS key"


@pytest.mark.parametrize("country", ["in", "us"])
def test_no_swap_moves_a_non_nsaid_cabinet_onto_an_nsaid(country: str) -> None:
    """FDA boxed warning: a swap may replace an NSAID, but never introduce one (combinations included)."""
    client = MedClashClient(country=country)
    nsaid = {r["key"] for r in client.execute_read_only(NSAID_BRANDS)}
    flagged_seen = 0
    for person in ("Mom", "Dad", "Grandpa"):
        cabinet = [r["brand_key"] for r in client.household_cabinet(person)]
        for flagged in cabinet:
            if flagged in nsaid:
                continue
            rows = client.run_query("safer_swap", {"flagged_brand": flagged, "brands": cabinet, "foods": []})
            flagged_seen += 1
            assert not {r["swap_brand_key"] for r in rows} & nsaid, (country, person, flagged)
    assert flagged_seen > 0
