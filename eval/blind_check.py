"""Rescore the blind set from the saved Gemini answers. No API key and no network needed.

Run from the repository root: python eval/blind_check.py
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import llm_cases
import llm_scoring

from eval.benchmark import FlatPairwiseBaseline, _is_pass

SUITE = "blind_v2"
SAVED = Path(__file__).with_name("llm_baseline.json")
LIVE = Path(__file__).with_name("live_second_opinion.json")


def main() -> None:
    """Score Gemini alone, the graph alone and both together on the 40 blind cases."""
    saved = {
        row["id"]: row
        for row in json.loads(SAVED.read_text(encoding="utf-8"))["cases"]
        if row["suite"] == SUITE
    }
    cases = [case for case in llm_cases.load_cases() if case["suite"] == SUITE]
    graph = llm_cases.graph_results(cases)
    rows = []
    for case in cases:
        answer = saved[case["id"]]
        score = llm_scoring.score_case(case, answer["llm_verdict"], answer["llm_types"])
        rows.append(answer | score | graph[f"{SUITE}:{case['id']}"])
    alone = llm_scoring.summarize(rows)
    both = llm_scoring.summarize_hybrid(rows)
    print(f"Blind set, {len(cases)} cases (saved Gemini answers, live graph check)")
    print(f"  Gemini alone: {alone['strict']}")
    print(f"  Graph alone:  {llm_scoring.summarize_graph(rows)['strict']}")
    print(f"  AI + graph:   {both['strict']}")
    print(f"  False alarms: {both['false_alarms']} of {alone['negatives']} clean controls")
    print(f"  Flat drug-pair table on today's data: {flat_table_score(cases)}")
    if LIVE.exists():
        print_live(cases, graph)


def flat_table_score(cases: list[dict[str, Any]]) -> int:
    """The obvious simple alternative: look up each pair in a table of interacting ingredients."""
    tables = {country: FlatPairwiseBaseline(path) for country, path in llm_cases.GRAPHS.items()}
    passed = 0
    for case in cases:
        verdict, rules, _ms = tables[case["country"]].evaluate(case)
        passed += int(_is_pass(case, verdict, rules))
    return passed


def print_live(cases: list[dict[str, Any]], graph: dict[str, dict[str, Any]]) -> None:
    """Score the live app's own second opinion (web/scripts/eval-second-opinion.mjs), one run per case."""
    answers = {a["id"]: a for a in json.loads(LIVE.read_text(encoding="utf-8"))["answers"]}
    rows = []
    for case in (c for c in cases if c["id"] in answers):
        answer = answers[case["id"]]
        verdict = llm_scoring.CLASH if answer["concerns"] else llm_scoring.NO_CLASH
        said = {"llm_verdict": verdict, "llm_types": [c["type"] for c in answer["concerns"]]}
        rows.append(case | said | llm_scoring.score_case(case, verdict, said["llm_types"]) | graph[f"{SUITE}:{case['id']}"])
    alone = llm_scoring.summarize(rows)
    both = llm_scoring.summarize_hybrid(rows)
    print(f"Live app's second opinion ({', '.join(sorted({a['model'] for a in answers.values()}))}), {len(rows)} cases")
    print(f"  AI alone:     {alone['strict']}")
    print(f"  AI + graph:   {both['strict']}")
    print(f"  False alarms: {both['false_alarms']} of {alone['negatives']} clean controls")
    for row in rows:
        if not row["strict_pass"]:
            graph_said = "right" if row["graph_pass"] else "wrong"
            print(f"  AI missed {row['id']} {row['brands']} {row['foods']}: graph {graph_said}")


if __name__ == "__main__":
    main()
