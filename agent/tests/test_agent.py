"""Offline test suite for MedClash caregiver assistant (`agent/ask.py`).

Tests 5+ caregiver questions, transactional household memory persistence (`remember`),
named-query-only tool execution, and medical disclaimer/no-"safe" guardrails.
Runs fully offline with zero API keys or network calls.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.ask import answer_offline, answer_with_gemini
from agent.fixture.build_fixture import build_fixture
from agent.tools import (
    DISCLAIMER,
    FIXTURE_QUERIES_DIR,
    OPTIONAL_QUERIES,
    REQUIRED_QUERIES,
    MedClashTools,
)

ALLOWED_TOOL_NAMES = (
    {q[:-7] for q in (*REQUIRED_QUERIES, *OPTIONAL_QUERIES)} | {"remember_medicine"}
)


@pytest.fixture()
def temp_db(tmp_path: Path) -> Path:
    """Create an isolated copy of the fixture Relate DB per test."""
    db_path = tmp_path / "medclash_test.rl"
    build_fixture(db_path)
    return db_path


def _assert_medical_guardrails(text: str) -> None:
    """Every answer must include the disclaimer and must never call anything 'safe'."""
    assert DISCLAIMER in text
    assert re.search(r"\bsafe\b", text, re.IGNORECASE) is None, (
        f"Forbidden word 'safe' appeared in answer:\n{text}"
    )


def _assert_named_tools_only(trace: list[dict]) -> None:
    """Agent may only call named queries (or transactional remember_medicine)."""
    assert len(trace) > 0
    for call in trace:
        assert call["tool"] in ALLOWED_TOOL_NAMES, f"Unexpected tool call: {call}"


def test_q1_grandpa_brufen_same_class_and_direct_interaction(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Can Grandpa take Brufen for knee pain?", tools)

    assert res["verdict"] == "CLASH_FOUND"
    assert (
        "Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Aspirin <-[CONTAINS]- Ecosprin 75"
        in res["text"]
    )
    assert "FDA" in res["text"]
    assert "Instead of Brufen 400" in res["text"]
    assert "Crocin Advance" in res["text"] or "Dolo 650" in res["text"]
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_q2_mom_cabinet_duplicate_paracetamol(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Check Mom's medicines", tools)

    assert res["verdict"] == "CLASH_FOUND"
    assert (
        "Dolo 650 -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest" in res["text"]
    )
    assert "1150 mg" in res["text"]
    assert "4000 mg" in res["text"]
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_q3_dad_grapefruit_enzyme_clash_and_swap(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Can Dad have grapefruit juice with Atorva 10?", tools)

    assert res["verdict"] == "CLASH_FOUND"
    assert (
        "Atorva 10 -[CONTAINS]-> Atorvastatin -[METABOLIZED_BY]-> CYP3A4 <-[INHIBITS]- Grapefruit juice"
        in res["text"]
    )
    assert "Rosuvas 10" in res["text"]
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_q4_dad_pan40_no_clash_found(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Can Dad take Pan 40?", tools)

    assert res["verdict"] == "NO_CLASH_FOUND"
    assert "No clash found in our data" in res["text"]
    assert res["clashes"] == []
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_q5_unknown_brand_refuses_to_hallucinate(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Can Mom take Xylobanzene 9000?", tools)

    assert res["verdict"] == "NOT_FOUND"
    assert "not checked" in res["text"]
    assert "no clash" not in res["text"].lower()
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_q6_direct_brand_pair_omez_clopilet_enzyme_clash(temp_db: Path) -> None:
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_offline("Can I take Omez 20 and Clopilet 75 together?", tools)

    assert res["verdict"] == "CLASH_FOUND"
    assert "CYP2C19" in res["text"]
    assert "Clopidogrel" in res["text"]
    assert "Omeprazole" in res["text"]
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_remember_persists_takes_edge_across_runs_and_rechecks(temp_db: Path) -> None:
    # Run 1: record "Mom started Crocin Cold & Flu"
    tools1 = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res1 = answer_offline("Mom started Crocin Cold & Flu", tools1)

    assert res1["intent"] == "remember"
    assert res1["verdict"] == "CLASH_FOUND"
    assert "Recorded: (Mom)-[:TAKES]->(Crocin Cold & Flu)" in res1["text"]
    assert (
        "Crocin Cold & Flu -[CONTAINS]-> Paracetamol <-[CONTAINS]- Dolo 650"
        in res1["text"]
    )
    assert (
        "Crocin Cold & Flu -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest"
        in res1["text"]
    )
    _assert_medical_guardrails(res1["text"])
    _assert_named_tools_only(res1["tool_trace"])

    # Run 2: brand-new process/connection reads persisted household memory from the .rl file
    tools2 = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    cabinet = tools2.household_cabinet("Mom")
    brand_names = {row["brand"] for row in cabinet}
    assert "Crocin Cold & Flu" in brand_names
    assert {"Dolo 650", "Sinarest", "Pan 40", "Crocin Cold & Flu"} <= brand_names


def test_gemini_mode_without_key_falls_back_cleanly(
    temp_db: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    tools = MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR)
    res = answer_with_gemini("Can Grandpa take Brufen for knee pain?", tools)

    assert res["verdict"] == "CLASH_FOUND"
    assert res["mode"].startswith("offline_fallback")
    _assert_medical_guardrails(res["text"])


def test_explain_flag_prints_queries_and_timings(
    temp_db: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    from agent.ask import main as ask_main

    code = ask_main(
        [
            "--db",
            str(temp_db),
            "--queries-dir",
            str(FIXTURE_QUERIES_DIR),
            "--explain",
            "Can Grandpa take Brufen for knee pain?",
        ]
    )
    assert code == 0
    out = capsys.readouterr().out
    assert "Show Your Working: Relate Queries & Timings" in out
    assert "Total Relate time:" in out
    assert "ms (" in out
    assert "Cypher:" in out
    assert "safer_swap" in out
    _assert_medical_guardrails(out)


def test_unknown_person_warns_explicitly(temp_db: Path) -> None:
    with MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        res = answer_offline("Can UncleBob take Dolo 650?", tools)
    assert res["verdict"] == "UNKNOWN_PERSON"
    assert "No household cabinet found for 'UncleBob'" in res["text"]
    assert "No clash found" not in res["text"]
    _assert_medical_guardrails(res["text"])
    _assert_named_tools_only(res["tool_trace"])


def test_hindi_telugu_hinglish_kinship_person_resolution(temp_db: Path) -> None:
    with MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        # Hindi Devanagari (दादाजी -> Grandpa)
        r_hi = answer_offline("दादाजी Brufen ले सकते हैं क्या?", tools)
        assert r_hi["person"] == "Grandpa"
        assert r_hi["verdict"] == "CLASH_FOUND"
        assert "Brufen" in r_hi["text"]
        _assert_medical_guardrails(r_hi["text"])

        # Telugu script (తాతయ్య -> Grandpa)
        r_te = answer_offline("తాతయ్య Brufen వేసుకోవచ్చా?", tools)
        assert r_te["person"] == "Grandpa"
        assert r_te["verdict"] == "CLASH_FOUND"
        assert "Brufen" in r_te["text"]
        _assert_medical_guardrails(r_te["text"])

        # Hinglish (dadaji -> Grandpa, mummy -> Mom, papa -> Dad)
        r_hg = answer_offline("Kya dadaji brufen le sakte hain?", tools)
        assert r_hg["person"] == "Grandpa"
        assert r_hg["verdict"] == "CLASH_FOUND"
        _assert_medical_guardrails(r_hg["text"])

        r_mom = answer_offline("Kya mummy Dolo 650 le sakti hain?", tools)
        assert r_mom["person"] == "Mom"
        assert r_mom["verdict"] == "CLASH_FOUND"
        _assert_medical_guardrails(r_mom["text"])

        r_dad = answer_offline("Kya papa grapefruit juice le sakte hain?", tools)
        assert r_dad["person"] == "Dad"
        assert r_dad["verdict"] == "CLASH_FOUND"
        _assert_medical_guardrails(r_dad["text"])

        # Unknown kinship (dadi / nani -> Grandma not in household DB): MUST warn, never "No clash found"
        for q in ("Can dadi take Dolo 650?", "Can nani take Dolo 650?", "दादी Dolo 650 ले सकती हैं?"):
            r_unk = answer_offline(q, tools)
            assert r_unk["verdict"] == "UNKNOWN_PERSON"
            assert "No household cabinet found for" in r_unk["text"]
            assert "No clash found" not in r_unk["text"]
            _assert_medical_guardrails(r_unk["text"])


def test_more_romanised_kinship_and_unknown_lists_members(temp_db: Path) -> None:
    with MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        r = answer_offline("Kya thatha brufen le sakte hain?", tools)
        assert r["person"] == "Grandpa" and r["verdict"] == "CLASH_FOUND"
        r = answer_offline("నాన్న Brufen వేసుకోవచ్చా?", tools)
        assert r["person"] == "Dad"
        r = answer_offline("అమ్మ Brufen", tools)
        assert r["person"] == "Mom"
        r = answer_offline("నానమ్మ Brufen", tools)
        assert r["verdict"] == "UNKNOWN_PERSON"
        for q in (
            "Kya ammamma brufen le sakti hain?",
            "Is Brufen safe for Ravi?",
            "Can Ramesh take Brufen?",
        ):
            r = answer_offline(q, tools)
            assert r["verdict"] == "UNKNOWN_PERSON", q
            assert "No clash found" not in r["text"], q
            assert "Known household members:" in r["text"], q
            assert "Grandpa" in r["text"], q


def test_hinglish_query_extracts_brand_and_person(temp_db: Path) -> None:
    with MedClashTools(db_path=temp_db, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        res = answer_offline("क्या Grandpa Brufen ले सकते हैं?", tools)
    assert res["verdict"] == "CLASH_FOUND"
    assert res["person"] == "Grandpa"
    assert "Brufen" in res["text"]
    _assert_medical_guardrails(res["text"])


def test_main_db_brufen_popularity_and_blocked_escape() -> None:
    with MedClashTools() as tools:
        res = answer_offline("Can Grandpa take Brufen for knee pain?", tools)
        assert "Brufen 400" in res["text"]
        assert "Brufen 200" not in res["text"]
        _assert_named_tools_only(res["tool_trace"])

        # Verify blocked_escape rule is wired into agent check_cabinet
        check = tools.check_cabinet(["nexito5", "omez20", "claribid500"], [])
        assert any(c.get("clash_type") == "blocked_escape" for c in check["clashes"])


def test_empty_household_db_handles_gracefully(tmp_path: Path) -> None:
    import relate

    empty_db = tmp_path / "empty_household.rl"
    build_fixture(empty_db)
    db = relate.connect(str(empty_db))
    try:
        db.execute("MATCH (p:Person) DETACH DELETE p")
        db.commit()
    finally:
        db.close()

    with MedClashTools(db_path=empty_db, queries_dir=FIXTURE_QUERIES_DIR) as tools:
        res = answer_offline("Can Grandpa take Dolo 650?", tools)
    assert "No household cabinet found for 'Grandpa'" in res["text"]
    _assert_medical_guardrails(res["text"])
