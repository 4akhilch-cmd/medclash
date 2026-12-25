"""Whole-cabinet test: how many known clashes do the app's AI, its graph, and both together list?

Run from the repository root: python eval/cabinet_check.py
A known clash counts as found when one concern names every item of that clash.

The AI runs are the ones named `..._app_run*.json`: they send each medicine exactly as the app
writes it on screen ("Plavix 75"), so a reader can reproduce them by pressing "Ask AI to check".
An earlier set of runs sent the case file's own wording ("Plavix 75 mg") and is kept but not scored.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

HERE = Path(__file__).parent
FOOD_WORDS = {"grapefruitjuice": "grapefruit", "leafygreens": "leafy"}
# Names the app writes differently from the case.
SHOWN_AS = {"percocet5mg325": "percocet5325", "benadrylallergy25": "benadrylallergyliquigels25", "advilpm200mg38": "advilpm20038"}


def lines(name: str) -> list[dict[str, Any]]:
    """Read one JSON object per line."""
    return [json.loads(row) for row in (HERE / name).read_text(encoding="utf-8").splitlines() if row.strip()]


def plain(text: str) -> str:
    """Lower case, letters and digits only, with dose units dropped.

    The case file writes "Percocet 5 mg/325 mg" and the app and the AI both write "Percocet 5/325",
    so units are removed from every side before comparing; otherwise a real answer counts as a miss.
    """
    stripped = re.sub(r"\b(mg|mcg|ug|iu|ml|g)\b", " ", FOOD_WORDS.get(text, text).lower())
    return re.sub(r"[^a-z0-9]", "", stripped)


def named(item: str, concern: dict[str, Any]) -> bool:
    """True when the concern lists this item."""
    return any(plain(item) in plain(x) or plain(x) in plain(item) for x in concern["items"])


def missed_clashes(cabinet: dict[str, Any], concerns: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Known clashes that no single concern names in full."""
    return [k for k in cabinet["known"] if not any(all(named(i, c) for i in k["items"]) for c in concerns)]


def graph_names(clash: dict[str, Any], result: dict[str, Any]) -> bool:
    """True when one warning on screen names both items. An item the app does not know can never be found."""
    keys = {n["brand"]: n["key"] for n in result["names"]}
    if any(item in keys and not keys[item] for item in clash["items"]):
        return False
    words = [plain(item).removesuffix("mg").removesuffix("mcg") for item in clash["items"]]
    return any(all(SHOWN_AS.get(w, w) in plain(card).replace("mg", "") for w in words) for card in result["warnings"][1:])


def show(label: str, cabinets: list[dict[str, Any]], missed: dict[str, list[dict[str, Any]]]) -> None:
    """Print one line of totals, then every clash that was left out."""
    total = sum(len(c["known"]) for c in cabinets)
    found = total - sum(map(len, missed.values()))
    print(f"{label}: {found} of {total} known clashes; every clash in {sum(not m for m in missed.values())} of {len(cabinets)} cabinets")
    for cabinet, left_out in missed.items():
        for clash in left_out:
            print(f"  {cabinet} left out {clash['case']} {' + '.join(clash['items'])} ({clash['severity']})")


def main() -> None:
    """Print the graph alone, then each AI run alone and together with the graph."""
    cabinets = lines("blind_v3_cabinets.jsonl")
    graph = {r["id"]: r for r in json.loads((HERE / "app_graph_blind_v3_cabinets.json").read_text(encoding="utf-8"))["results"]}
    graph_missed = {c["id"]: [k for k in c["known"] if not graph_names(k, graph[c["id"]])] for c in cabinets}
    show("Graph alone", cabinets, graph_missed)
    for number, path in enumerate(sorted(HERE.glob("live_second_opinion_blind_v3_cabinets_app_run*.json")), start=1):
        answers = {row["id"]: row["concerns"] for row in json.loads(path.read_text(encoding="utf-8"))["answers"]}
        missed = {c["id"]: missed_clashes(c, answers[c["id"]]) for c in cabinets}
        show(f"AI alone, run {number}", cabinets, missed)
        both = {key: [k for k in left if k in graph_missed[key]] for key, left in missed.items()}
        show(f"AI + graph, run {number}", cabinets, both)


if __name__ == "__main__":
    main()
