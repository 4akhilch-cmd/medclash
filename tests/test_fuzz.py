"""Hypothesis property & fuzz tests for MedClash clinical guardrails and stability.

Verifies across randomized multi-medicine Indian cabinets and arbitrary inputs that:
1. MedClash never crashes on any combination of real brands, foods, or search strings.
2. No user-facing explanation, rule, message, or disclaimer ever contains the word "safe".
3. The mandatory medical disclaimer is always present.
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from medclash.queries import DISCLAIMER, MedClashClient
from medclash.timetable import build_timetable

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CURATED_DIR = DATA_DIR / "curated"

SAFE_WORD_RE = re.compile(r"\bsafe\b", re.IGNORECASE)

with (CURATED_DIR / "brands.csv").open(encoding="utf-8", newline="") as _f:
    ALL_BRAND_KEYS = sorted({row["key"].strip() for row in csv.DictReader(_f) if row.get("key")})

with (CURATED_DIR / "foods.csv").open(encoding="utf-8", newline="") as _f:
    ALL_FOOD_KEYS = sorted({row["key"].strip() for row in csv.DictReader(_f) if row.get("key")})

_CLIENT = MedClashClient(DATA_DIR / "medclash.rl")


def _assert_no_safe_word(text: str, context: str) -> None:
    assert SAFE_WORD_RE.search(text) is None, f'Forbidden word "safe" found in {context}: {text!r}'


@settings(
    max_examples=15,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
@given(
    brands=st.lists(st.sampled_from(ALL_BRAND_KEYS), min_size=1, max_size=8, unique=True),
    foods=st.lists(st.sampled_from(ALL_FOOD_KEYS), min_size=0, max_size=3, unique=True),
)
def test_fuzz_random_cabinets_never_crash_never_say_safe_always_have_disclaimer(
    brands: list[str],
    foods: list[str],
) -> None:
    """Random 1-8 medicine cabinets + random foods never crash, never say 'safe', always include disclaimer."""
    res = _CLIENT.check_cabinet(brands, foods)
    assert isinstance(res, dict)
    assert DISCLAIMER in str(res.get("disclaimer", ""))
    _assert_no_safe_word(str(res.get("disclaimer", "")), "check_cabinet.disclaimer")

    for clash in res.get("clashes", []):
        explain = str(clash.get("explain", ""))
        _assert_no_safe_word(explain, f"clash.explain ({clash.get('clash_type')})")
        assert clash.get("severity") in {"major", "moderate", "minor"}
        assert str(clash.get("evidence_level", "")).strip()
        assert str(clash.get("source", "")).startswith("http")

    for f_row in _CLIENT.food_interactions(brands, foods):
        _assert_no_safe_word(str(f_row.get("explain", "")), "food_interaction.explain")
        assert str(f_row.get("evidence_level", "")).strip()
        assert str(f_row.get("source", "")).startswith("http")

    for s_row in _CLIENT.spacing(brands, foods):
        _assert_no_safe_word(str(s_row.get("explain", "")), "spacing.explain")
        assert str(s_row.get("evidence_level", "")).strip()
        assert str(s_row.get("source", "")).startswith("http")


@settings(
    max_examples=15,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
@given(
    brands=st.lists(st.sampled_from(ALL_BRAND_KEYS), min_size=1, max_size=6, unique=True),
)
def test_fuzz_random_cabinets_timetable_never_crashes_or_says_safe(brands: list[str]) -> None:
    """Random cabinets produce a valid timetable or explicit conflict list, never crash, never say 'safe'."""
    tt = build_timetable(_CLIENT, brands=brands)
    assert isinstance(tt, dict)
    assert DISCLAIMER in str(tt.get("disclaimer", ""))
    _assert_no_safe_word(str(tt.get("disclaimer", "")), "timetable.disclaimer")
    _assert_no_safe_word(str(tt.get("message", "")), "timetable.message")

    serialized = json.dumps(tt, ensure_ascii=False)
    _assert_no_safe_word(serialized, "timetable.json")

    if tt.get("feasible"):
        placed = [
            item["brand_key"]
            for items in tt.get("slots", {}).values()
            for item in items
        ]
        assert len(placed) == len(set(placed))
    else:
        assert len(tt.get("conflicts", [])) >= 1


@settings(
    max_examples=20,
    deadline=None,
    suppress_health_check=[HealthCheck.too_slow],
)
@given(query=st.text(alphabet=st.characters(min_codepoint=32, max_codepoint=126), min_size=0, max_size=24))
def test_fuzz_random_brand_search_queries_never_crash(query: str) -> None:
    """Arbitrary printable search strings never crash find_brand."""
    rows = _CLIENT.find_brand(query, limit=5)
    assert isinstance(rows, list)
    assert len(rows) <= 5
