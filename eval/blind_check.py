"""Rescore the blind set from the saved Gemini answers. No API key and no network needed.

Run from the repository root: python eval/blind_check.py
"""

from __future__ import annotations

import json
from pathlib import Path

import llm_cases
import llm_scoring

SUITE = "blind_v2"
SAVED = Path(__file__).with_name("llm_baseline.json")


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


if __name__ == "__main__":
    main()
