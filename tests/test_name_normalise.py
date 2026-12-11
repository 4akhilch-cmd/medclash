"""Name normalisation, "Did you mean", US acetaminophen wording and the fuzzy-name runner."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "data"))
sys.path.insert(0, str(ROOT / "eval"))
sys.path.insert(0, str(ROOT))

import fuzzy_runner
from medclash.name_normalise import (
    expand_abbreviations,
    normalise_query,
    replace_number_words,
    spoken_number,
    transliterate_indic,
)
from medclash.queries import MedClashClient
from medclash.safety import country_from_db_path, localise_result, localise_text


@pytest.fixture(scope="module")
def india() -> MedClashClient:
    return MedClashClient(country="in")


@pytest.fixture(scope="module")
def us() -> MedClashClient:
    return MedClashClient(country="us")


@pytest.mark.parametrize(
    ("words", "value"),
    [(["six", "fifty"], 650), (["six", "five", "zero"], 650), (["five", "hundred"], 500), (["one", "twenty", "five"], 125),
     (["sixty", "five"], 65), (["one", "thousand"], 1000), (["fifty"], 50), (["six"], 6)],
)  # fmt: skip
def test_spoken_number(words: list[str], value: int) -> None:
    assert spoken_number(words) == value


def test_spoken_number_rejects_non_numbers() -> None:
    assert spoken_number(["dolo"]) is None


@pytest.mark.parametrize(
    ("typed", "expected"),
    [("dolo six fifty", "dolo 650"), ("One A Day", "One A Day"), ("tylenol xs", "tylenol extra strength"),
     ("Dolo 650", "Dolo 650"), ("डोलो ६५०", "dolo 650"), ("సినారెస్ట్", "sinarest"), ("  ", "")],
)  # fmt: skip
def test_normalise_query(typed: str, expected: str) -> None:
    assert normalise_query(typed) == expected
    assert normalise_query(normalise_query(typed)) == expected  # idempotent


def test_helpers_pass_through() -> None:
    assert replace_number_words("crocin advance") == "crocin advance"
    assert expand_abbreviations("Tylenol XS") == "Tylenol extra strength"
    assert transliterate_indic("abc") == "abc"


@pytest.mark.parametrize(
    ("typed", "key"),
    [("Sinarast", "sinarest"), ("dolo six fifty", "dolo650"), ("डोलो ६५०", "dolo650"), ("सिनारेस्ट", "sinarest")],
)
def test_india_resolution_with_normalisation(india: MedClashClient, typed: str, key: str) -> None:
    assert india.resolve_brand_key(typed) == key


def test_us_tylenol_xs_resolves_to_extra_strength(us: MedClashClient) -> None:
    assert us.resolve_brand_key("tylenol xs") == "tylenolextrastrength500"


def test_normalisation_never_makes_unknown_names_match(india: MedClashClient) -> None:
    assert india.resolve_brand_key("Zzzfoo") is None
    assert india.resolve_brand_key("dolo fifty") is None  # 50 is not 650


def test_did_you_mean(india: MedClashClient) -> None:
    key, name, _ = india.resolve_brand_named("Sinarast")
    assert india.did_you_mean("Sinarast", key, name) == "Sinarest"
    key, name, _ = india.resolve_brand_named("Sinarest")
    assert india.did_you_mean("Sinarest", key, name) is None
    assert india.did_you_mean("Zzzfoo", None, None) is None


def test_cli_prints_did_you_mean(capsys: pytest.CaptureFixture[str]) -> None:
    from medclash.__main__ import main

    main(["check", "sinarast", "dolo six fifty"])
    out = capsys.readouterr().out
    assert "Did you mean Sinarest?" in out
    assert "Dolo 650" in out


def test_cli_us_says_acetaminophen(capsys: pytest.CaptureFixture[str]) -> None:
    from medclash.__main__ import main

    main(["--country", "us", "check", "tylenol xs", "NyQuil Cold & Flu"])
    out = capsys.readouterr().out
    assert "Acetaminophen (paracetamol)" in out


def test_localise_text() -> None:
    assert localise_text("Paracetamol (325 mg)", "us") == "Acetaminophen (paracetamol) (325 mg)"
    assert localise_text("Paracetamol (acetaminophen)", "us") == "Paracetamol (acetaminophen)"
    assert localise_text("Paracetamol", "in") == "Paracetamol"
    assert localise_text(localise_text("Paracetamol", "us"), "us") == "Acetaminophen (paracetamol)"


def test_localise_result_walks_structures() -> None:
    out = localise_result({"a": ["Paracetamol", 3], "b": {"c": "x"}}, "us")
    assert out == {"a": ["Acetaminophen (paracetamol)", 3], "b": {"c": "x"}}


def test_country_from_db_path() -> None:
    assert country_from_db_path("data/medclash-us.rl") == "us"
    assert country_from_db_path("data/medclash.rl") == "in"


def test_fuzzy_runner_reports_failures(tmp_path: Path) -> None:
    cases = [
        {"id": "t1", "country": "in", "kind": "typo", "typed": "Sinarast", "expected": "sinarest"},
        {"id": "t2", "country": "in", "kind": "neg", "typed": "Zzzfoo", "expected": "sinarest"},
    ]
    results = fuzzy_runner.run_cases(cases)
    report = fuzzy_runner.format_report(results)
    assert "1/2" in report
    assert "FAIL t2" in report
    out = tmp_path / "r.md"
    path = tmp_path / "c.jsonl"
    path.write_text("\n".join(__import__("json").dumps(c) for c in cases), encoding="utf-8")
    assert fuzzy_runner.main(["--cases", str(path), "--out", str(out)]) == 0
    assert "1/2" in out.read_text(encoding="utf-8")


def test_fuzzy_set_has_no_wrong_matches() -> None:
    """A wrong match is worse than 'not checked': no case may resolve to a different brand."""
    results = fuzzy_runner.run_cases(fuzzy_runner.load_cases(fuzzy_runner.DEFAULT_CASES))
    wrong = [r for r in results if r["got"] is not None and r["got"] != r["expected"]]
    assert wrong == []
