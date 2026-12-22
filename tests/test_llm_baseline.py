"""Offline checks for the plain-LLM baseline outputs (no network, no graph)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "eval"))

import llm_scoring as sc

EVAL_JSON = REPO_ROOT / "eval" / "llm_baseline.json"
WEB_JSON = REPO_ROOT / "web" / "public" / "llm-baseline.json"
CASE_KEYS = {
    "id", "suite", "country", "brands", "foods", "brand_keys", "food_keys",
    "expected_verdict", "expected_rule", "llm_verdict", "llm_types", "llm_explanation",
    "strict_pass", "lenient_pass", "model", "graph_verdict", "graph_rules", "graph_pass",
}
LLM_KEYS = ("strict", "lenient", "total", "negatives", "false_alarms", "by_category")


@pytest.fixture(scope="module")
def report() -> dict:
    return json.loads(EVAL_JSON.read_text(encoding="utf-8"))


def test_top_level_schema(report: dict) -> None:
    for key in ("model", "run_at", "temperature", "prompt_template", "suites", "cases", "runs"):
        assert key in report
    assert isinstance(report["model"], str) and report["model"]
    assert set(report["suites"]) == {"ablation", "blind_v2"}
    for suite in report["suites"].values():
        assert suite["total"] == 40
        assert {"strict", "lenient", "total", "false_alarms", "caught", "verified"} <= set(suite["hybrid"])


def test_case_schema(report: dict) -> None:
    assert all(c["model"] == report["model"] for c in report["cases"])
    for case in report["cases"]:
        assert set(case) >= CASE_KEYS, case["id"]
        assert case["country"] in ("in", "us")
        assert isinstance(case["brand_keys"], list) and isinstance(case["food_keys"], list)
        assert len(case["llm_explanation"]) <= sc.MAX_EXPLANATION


def test_summaries_match_case_passes(report: dict) -> None:
    for name, summary in report["suites"].items():
        rows = [c for c in report["cases"] if c["suite"] == name]
        assert {k: summary[k] for k in LLM_KEYS} == sc.summarize(rows)
        assert summary["hybrid"] == sc.summarize_hybrid(rows)
        assert summary["graph"] == sc.summarize_graph(rows)
        assert sum(c["total"] for c in summary["by_category"].values()) == summary["total"]


def test_passes_recomputed_from_answers(report: dict) -> None:
    for case in report["cases"]:
        expected = sc.score_case(case, case["llm_verdict"], case["llm_types"])
        assert case["strict_pass"] == expected["strict_pass"], case["id"]
        assert case["lenient_pass"] == expected["lenient_pass"], case["id"]


def test_runs_have_one_model_each(report: dict) -> None:
    models = [r["model"] for r in report["runs"]]
    assert len(models) == len(set(models)) and report["model"] in models
    for run in report["runs"]:
        for name, summary in run["suites"].items():
            rows = [c for c in run["cases"] if c["suite"] == name]
            assert summary["strict"] == sum(c["strict_pass"] for c in rows)
            assert summary["lenient"] == sum(c["lenient_pass"] for c in rows)


def test_web_copy_matches_and_is_small(report: dict) -> None:
    assert WEB_JSON.stat().st_size < 150_000
    assert json.loads(WEB_JSON.read_text(encoding="utf-8")) == report


def test_parse_answer_strips_fences() -> None:
    answer = '```json\n{"verdict":"clash_found","types":["Spacing"],"explanation":"x"}\n```'
    assert sc.parse_answer(answer) == ("CLASH_FOUND", ["spacing"], "x", True)
    assert sc.parse_answer("not json")[3] is False


def test_rules_fired_mirrors_benchmark() -> None:
    fuzzy = {"expected_verdict": "CLASH_FOUND", "expected_rule": "fuzzy_brand"}
    assert sc.score_case(fuzzy, "CLASH_FOUND", [])["strict_pass"]
    refusal = {"expected_verdict": "NOT_FOUND", "expected_rule": "refusal"}
    assert sc.score_case(refusal, "NOT_FOUND", ["none"])["strict_pass"]
    dup = {"expected_verdict": "CLASH_FOUND", "expected_rule": "duplicate_ingredient"}
    assert not sc.score_case(dup, "CLASH_FOUND", ["same_class"])["strict_pass"]
    assert sc.score_case(dup, "CLASH_FOUND", ["same_class"])["lenient_pass"]


def _row(expected: str, llm: str, graph: str, **extra: object) -> dict:
    base = {"expected_verdict": expected, "expected_rule": "none" if expected == "NO_CLASH_FOUND" else "any"}
    base |= {"llm_verdict": llm, "graph_verdict": graph, "strict_pass": llm == expected}
    base |= {"lenient_pass": llm == expected, "graph_pass": graph == expected, "category": "x"}
    return base | extra


def test_hybrid_union_and_false_alarms() -> None:
    rows = [
        _row("CLASH_FOUND", "NO_CLASH_FOUND", "CLASH_FOUND"),
        _row("CLASH_FOUND", "CLASH_FOUND", "NO_CLASH_FOUND"),
        _row("NO_CLASH_FOUND", "CLASH_FOUND", "NO_CLASH_FOUND"),
        _row("NO_CLASH_FOUND", "NO_CLASH_FOUND", "NO_CLASH_FOUND"),
    ]
    summary = sc.summarize_hybrid(rows)
    assert summary == {"strict": 3, "lenient": 3, "total": 4, "false_alarms": 1, "caught": 2, "verified": 1}


def test_explanation_check_counts() -> None:
    vocab = {"paracetamol": "Paracetamol", "acetaminophen": "Paracetamol", "ibuprofen": "Ibuprofen"}
    rows = [
        {"id": "a", "category": "duplicate_ingredient", "graph_ingredients": ["Paracetamol"],
         "llm_explanation": "Both contain acetaminophen; keep under 4,000 mg per day."},
        {"id": "b", "category": "duplicate_ingredient", "graph_ingredients": ["Paracetamol"],
         "llm_explanation": "Both contain ibuprofen."},
    ]
    result = sc.explanation_check(rows, vocab)
    assert result["states_daily_number"] == 1
    assert sc.states_daily_number("Ensure the total daily intake does not exceed 4 grams.")
    assert sc.mentions_limit_only("Risk of exceeding the maximum daily dose.")
    assert not sc.states_daily_number("Calpol 500 and Combiflam exceed the maximum daily dose.")
    assert result["contradictions"] == [{"id": "b", "not_in_graph": ["Ibuprofen"]}]
