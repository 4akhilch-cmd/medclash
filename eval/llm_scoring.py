"""Offline scoring for the plain-LLM baseline (no network, no graph needed).

Pass logic is copied from `_is_pass` / `_evaluate_relate` in eval/benchmark.py so
the offline test can import it without opening the graph.
"""

from __future__ import annotations

import json
import re
from typing import Any

MAX_EXPLANATION = 400
VERDICTS = ("CLASH_FOUND", "NO_CLASH_FOUND", "NOT_FOUND", "UNKNOWN_PERSON")
CLASH = "CLASH_FOUND"
NO_CLASH = "NO_CLASH_FOUND"

_AMOUNT = r"\d[\d,.]*\s*(?:mg|g|grams?)\b"
_PER_DAY = r"(?:/\s*day|per day|a day|daily|in 24|24[- ]hour)"
# A number tied to a day in the same sentence: "4 g a day", "total daily intake ... 4 grams".
_DAILY_AMOUNT = re.compile(rf"{_AMOUNT}[^;]{{0,40}}?{_PER_DAY}|{_PER_DAY}[^.;]{{0,60}}?{_AMOUNT}", re.IGNORECASE)
_LIMIT_WORD = re.compile(r"\b(?:limits?|maximum|daily max)\b", re.IGNORECASE)


def is_pass(expected_verdict: str, expected_rule: str, verdict: str, rules: list[str]) -> bool:
    """Same logic as `_is_pass` in eval/benchmark.py."""
    if verdict != expected_verdict:
        return False
    if expected_rule in ("none", "any", ""):
        return True
    return expected_rule in rules


def rules_fired(case: dict[str, Any], verdict: str, types: list[str]) -> list[str]:
    """Map the model's answer onto benchmark rule names, mirroring `_evaluate_relate`."""
    rules = [t for t in types if t != "none"]
    if verdict == "NOT_FOUND":
        rules.append("refusal")
    if verdict == "UNKNOWN_PERSON":
        rules.append("unknown_person_warning")
    if case["expected_rule"] in ("fuzzy_brand", "hindi_input") and verdict == CLASH:
        rules.append(case["expected_rule"])
    return rules


def score_case(case: dict[str, Any], verdict: str, types: list[str]) -> dict[str, bool]:
    rules = rules_fired(case, verdict, types)
    strict = is_pass(case["expected_verdict"], case["expected_rule"], verdict, rules)
    return {"strict_pass": strict, "lenient_pass": verdict == case["expected_verdict"]}


def parse_answer(text: str) -> tuple[str, list[str], str, bool]:
    """Return (verdict, types, explanation, parse_ok). Strips code fences."""
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.IGNORECASE)
    match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
    try:
        data = json.loads(match.group(0) if match else cleaned)
    except (json.JSONDecodeError, AttributeError):
        return "PARSE_ERROR", [], text.strip()[:MAX_EXPLANATION], False
    verdict = str(data.get("verdict", "")).strip().upper()
    raw_types = data.get("types") or []
    types = [str(t).strip().lower() for t in raw_types] if isinstance(raw_types, list) else []
    explanation = str(data.get("explanation", "")).strip()[:MAX_EXPLANATION]
    return verdict, types, explanation, verdict in VERDICTS


def is_negative(row: dict[str, Any]) -> bool:
    return row["expected_verdict"] == NO_CLASH and row["expected_rule"] == "none"


def summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    by_cat: dict[str, dict[str, int]] = {}
    for r in rows:
        cat = by_cat.setdefault(r["category"], {"total": 0, "strict": 0, "lenient": 0})
        cat["total"] += 1
        cat["strict"] += int(r["strict_pass"])
        cat["lenient"] += int(r["lenient_pass"])
    negatives = [r for r in rows if is_negative(r)]
    return {
        "strict": sum(int(r["strict_pass"]) for r in rows),
        "lenient": sum(int(r["lenient_pass"]) for r in rows),
        "total": len(rows),
        "negatives": len(negatives),
        "false_alarms": sum(1 for r in negatives if r["llm_verdict"] == CLASH),
        "by_category": by_cat,
    }


# ---------------------------------------------------------------- AI + graph union


def hybrid_case(row: dict[str, Any]) -> dict[str, bool]:
    """Union of the two checkers.

    Negative controls pass only if neither checker raises CLASH_FOUND and at least one
    says NO_CLASH_FOUND. Every other case passes if either checker passes on its own
    (strict uses each checker's strict pass; lenient uses verdicts only).
    """
    if is_negative(row):
        ok = CLASH not in (row["llm_verdict"], row["graph_verdict"]) and NO_CLASH in (
            row["llm_verdict"],
            row["graph_verdict"],
        )
        return {"strict": ok, "lenient": ok}
    graph_lenient = row["graph_verdict"] == row["expected_verdict"]
    return {
        "strict": row["strict_pass"] or row["graph_pass"],
        "lenient": row["lenient_pass"] or graph_lenient,
    }


def summarize_hybrid(rows: list[dict[str, Any]]) -> dict[str, Any]:
    results = [(r, hybrid_case(r)) for r in rows]
    negatives = [r for r in rows if is_negative(r)]
    return {
        "strict": sum(int(h["strict"]) for _, h in results),
        "lenient": sum(int(h["lenient"]) for _, h in results),
        "total": len(rows),
        "false_alarms": sum(1 for r in negatives if CLASH in (r["llm_verdict"], r["graph_verdict"])),
        "caught": sum(1 for r, h in results if h["lenient"] and r["expected_verdict"] == CLASH),
        "verified": sum(1 for r in rows if r["expected_verdict"] == CLASH and r["graph_verdict"] == CLASH),
    }


def summarize_graph(rows: list[dict[str, Any]]) -> dict[str, Any]:
    negatives = [r for r in rows if is_negative(r)]
    return {
        "strict": sum(int(r["graph_pass"]) for r in rows),
        "total": len(rows),
        "false_alarms": sum(1 for r in negatives if r["graph_verdict"] == CLASH),
    }


# ---------------------------------------------------------------- explanation facts


def states_daily_number(text: str) -> bool:
    """True when the text gives an actual daily total or limit, e.g. "4 grams a day"."""
    return bool(_DAILY_AMOUNT.search(text))


def mentions_limit_only(text: str) -> bool:
    """True when a daily limit is mentioned but no number is given."""
    return bool(_LIMIT_WORD.search(text)) and not states_daily_number(text)


def mentioned_ingredients(text: str, vocabulary: dict[str, str]) -> set[str]:
    """Canonical ingredient names whose name or alias appears as a word in the text."""
    low = text.lower()
    return {canon for word, canon in vocabulary.items() if re.search(rf"\b{re.escape(word)}\b", low)}


def explanation_check(rows: list[dict[str, Any]], vocabulary: dict[str, str]) -> dict[str, Any]:
    """Duplicate-ingredient cases: daily amount stated, and ingredients not in the graph.

    A "contradiction" is an ingredient named in the explanation that the graph does
    not list for any brand in that case (only cases whose brands all resolve).
    """
    dup = [r for r in rows if r["category"] == "duplicate_ingredient" and r["llm_explanation"]]
    checked = [r for r in dup if r.get("graph_ingredients")]
    contradictions = []
    for r in checked:
        extra = mentioned_ingredients(r["llm_explanation"], vocabulary) - set(r["graph_ingredients"])
        if extra:
            contradictions.append({"id": r["id"], "not_in_graph": sorted(extra)})
    return {
        "duplicate_cases": len(dup),
        "states_daily_number": sum(1 for r in dup if states_daily_number(r["llm_explanation"])),
        "mentions_limit_without_number": sum(1 for r in dup if mentions_limit_only(r["llm_explanation"])),
        "ingredient_checked": len(checked),
        "contradicting_graph": len(contradictions),
        "contradictions": contradictions,
    }
