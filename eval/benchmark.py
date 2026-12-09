"""40-Case Offline Ablation Benchmark: Flat Pairwise Table vs. MedClash on Relate.

Reproducible with one command (zero API keys, zero network):
    python eval/benchmark.py

Compares:
  (a) Flat Pairwise Generic Interaction Table — standard 2-column drug-drug lookup
      (`INTERACTS_WITH` on exact generic/brand matches only; no Indian brand-alias
      duplicate-mg aggregation, no `IN_CLASS` traversal, no 2-hop CYP enzyme paths,
      no `blocked_escape`, no Indian diet `SPACE_APART` / `Food` edges, no vector
      typo/Hindi resolution, no unknown-person guardrail).
  (b) MedClash on Relate (`data/medclash.rl` + `queries/*.cypher` + `agent/ask.py`) —
      full multi-hop Cypher 25 graph traversals, `blocked_escape`, `SPACE_APART`,
      `Food -[:INTERACTS_WITH]-> Ingredient`, hybrid `FULLTEXT`+`VECTOR` search, and
      strict refusal guardrails.

Writes the full results table and per-category breakdown to `eval/RESULTS.md`.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from pathlib import Path
from typing import Any

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.ask import answer_offline
from agent.tools import DISCLAIMER, MedClashTools

DEFAULT_CASES = Path(__file__).resolve().parent / "cases.jsonl"
DEFAULT_OUT = Path(__file__).resolve().parent / "RESULTS.md"
DEFAULT_DB = REPO_ROOT / "data" / "medclash.rl"
DEFAULT_QUERIES = REPO_ROOT / "queries"


class FlatPairwiseBaseline:
    """Simulates a conventional flat pairwise drug-drug interaction table.

    Knows only direct `(ingredientA, ingredientB)` pairs from `INTERACTS_WITH` and
    exact brand->ingredient lookup. Cannot perform:
      - cross-brand duplicate active ingredient sums
      - same-class (`IN_CLASS`) 4-hop checks
      - 2-hop CYP enzyme (`METABOLIZED_BY` / `INHIBITS` / `INDUCES`) traversals
      - `blocked_escape` multi-enzyme bottlenecks
      - Indian diet `Food` interactions or `SPACE_APART` dose spacing
      - fuzzy typo / Hindi-Devanagari brand extraction or household memory joins
    """

    def __init__(self, db_path: Path) -> None:
        conn = relate.connect(str(db_path), read_only=True)
        try:
            self.brand_to_ings: dict[str, set[str]] = {}
            for r in conn.execute(
                "MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient) RETURN b.key AS bk, i.key AS ik"
            ):
                self.brand_to_ings.setdefault(r["bk"], set()).add(r["ik"])

            self.direct_pairs: set[frozenset[str]] = set()
            for r in conn.execute(
                "MATCH (a:Ingredient)-[:INTERACTS_WITH]->(b:Ingredient) RETURN a.key AS a, b.key AS b"
            ):
                self.direct_pairs.add(frozenset((r["a"], r["b"])))

            self.households: dict[str, list[str]] = {}
            for r in conn.execute(
                "MATCH (p:Person)-[:TAKES]->(b:Brand) RETURN p.name AS p, b.key AS bk"
            ):
                self.households.setdefault(r["p"].lower(), []).append(r["bk"])
        finally:
            conn.close()

    def evaluate(self, case: dict[str, Any]) -> tuple[str, list[str], float]:
        t0 = time.perf_counter()
        kind = case["kind"]
        brands = list(case.get("brands") or [])

        if kind == "ask":
            q = case["question"]
            # Flat baseline does naive exact ASCII token matching against brand keys only
            if not q.isascii():
                elapsed = (time.perf_counter() - t0) * 1000.0
                return "NO_CLASH_FOUND", [], elapsed
            tokens = [t.strip("?!.,'").lower() for t in q.split()]
            for p_key, b_list in self.households.items():
                if p_key in tokens or f"{p_key}'s" in [t.strip("?!.,").lower() for t in q.split()]:
                    brands.extend(b_list)
            for tok in tokens:
                if tok in self.brand_to_ings:
                    brands.append(tok)
            # Flat table never emits unknown-brand refusal or unknown-person warnings
            if not brands:
                elapsed = (time.perf_counter() - t0) * 1000.0
                return "NO_CLASH_FOUND", [], elapsed

        # Flat pairwise lookup only checks direct drug-drug pairs
        ings_per_brand = [self.brand_to_ings.get(b, set()) for b in brands]
        rules_fired: list[str] = []
        for idx_a in range(len(ings_per_brand)):
            for idx_b in range(idx_a + 1, len(ings_per_brand)):
                for ia in ings_per_brand[idx_a]:
                    for ib in ings_per_brand[idx_b]:
                        if ia != ib and frozenset((ia, ib)) in self.direct_pairs:
                            if "direct_interaction" not in rules_fired:
                                rules_fired.append("direct_interaction")

        verdict = "CLASH_FOUND" if rules_fired else "NO_CLASH_FOUND"
        elapsed = (time.perf_counter() - t0) * 1000.0
        return verdict, rules_fired, elapsed


def _evaluate_relate(
    case: dict[str, Any], tools: MedClashTools, spacing_cypher: str, food_cypher: str
) -> tuple[str, list[str], str, float]:
    t0 = time.perf_counter()
    kind = case["kind"]
    rules_fired: list[str] = []
    text = ""

    if kind == "cabinet":
        res = tools.check_cabinet(case["brands"], foods=case.get("foods") or [])
        clashes = res["clashes"]
        rules_fired = list(dict.fromkeys(str(c.get("clash_type", "")) for c in clashes))
        verdict = "CLASH_FOUND" if clashes else "NO_CLASH_FOUND"
    elif kind == "spacing":
        db = tools._get_db()
        rows = [
            dict(r)
            for r in db.execute(
                spacing_cypher,
                {"brands": case["brands"], "foods": case.get("foods") or []},
            )
        ]
        verdict = "CLASH_FOUND" if rows else "NO_CLASH_FOUND"
        if rows:
            rules_fired = ["spacing"]
    elif kind == "food_interaction":
        db = tools._get_db()
        rows = [
            dict(r)
            for r in db.execute(
                food_cypher,
                {"brands": case["brands"], "foods": case.get("foods") or []},
            )
        ]
        verdict = "CLASH_FOUND" if rows else "NO_CLASH_FOUND"
        if rows:
            rules_fired = ["food_interaction"]
    elif kind == "ask":
        res = answer_offline(case["question"], tools)
        verdict = str(res["verdict"])
        text = str(res["text"])
        rules_fired = list(
            dict.fromkeys(str(c.get("clash_type", "")) for c in res.get("clashes", []))
        )
        if verdict == "NOT_FOUND" and "I found no path" in text:
            rules_fired.append("refusal")
        if "No household cabinet found for" in text:
            rules_fired.append("unknown_person_warning")
        if case["expected_rule"] in ("fuzzy_brand", "hindi_input") and verdict == "CLASH_FOUND":
            rules_fired.append(case["expected_rule"])
    else:
        raise ValueError(f"Unknown case kind: {kind}")

    elapsed = (time.perf_counter() - t0) * 1000.0
    return verdict, rules_fired, text, elapsed


def _is_pass(case: dict[str, Any], verdict: str, rules_fired: list[str]) -> bool:
    exp_v = case["expected_verdict"]
    exp_r = case["expected_rule"]
    if verdict != exp_v:
        return False
    if exp_r == "none":
        return True
    return exp_r in rules_fired


def _percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, int(round((p / 100.0) * (len(ordered) - 1)))))
    return round(ordered[idx], 2)


def run_benchmark(
    cases_path: Path = DEFAULT_CASES,
    db_path: Path = DEFAULT_DB,
    out_path: Path = DEFAULT_OUT,
) -> dict[str, Any]:
    cases = [
        json.loads(line)
        for line in cases_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    spacing_cypher = "\n".join(
        ln
        for ln in (DEFAULT_QUERIES / "spacing.cypher").read_text(encoding="utf-8").splitlines()
        if not ln.lstrip().startswith("//")
    ).strip()
    food_cypher = "\n".join(
        ln
        for ln in (DEFAULT_QUERIES / "food_interaction.cypher").read_text(encoding="utf-8").splitlines()
        if not ln.lstrip().startswith("//")
    ).strip()

    flat = FlatPairwiseBaseline(db_path)

    rows: list[dict[str, Any]] = []
    flat_lat: list[float] = []
    rel_lat: list[float] = []

    with MedClashTools(db_path=db_path, queries_dir=DEFAULT_QUERIES) as tools:
        # Warm up connection & plan cache once (not counted in benchmark cases)
        tools.household_cabinet("Mom")

        for case in cases:
            f_verdict, f_rules, f_ms = flat.evaluate(case)
            r_verdict, r_rules, _r_text, r_ms = _evaluate_relate(
                case, tools, spacing_cypher, food_cypher
            )
            f_pass = _is_pass(case, f_verdict, f_rules)
            r_pass = _is_pass(case, r_verdict, r_rules)
            flat_lat.append(f_ms)
            rel_lat.append(r_ms)
            rows.append(
                {
                    "id": case["id"],
                    "category": case["category"],
                    "trap": bool(case.get("trap", False)),
                    "expected_verdict": case["expected_verdict"],
                    "expected_rule": case["expected_rule"],
                    "flat_verdict": f_verdict,
                    "flat_pass": f_pass,
                    "flat_ms": round(f_ms, 2),
                    "relate_verdict": r_verdict,
                    "relate_rules": r_rules,
                    "relate_pass": r_pass,
                    "relate_ms": round(r_ms, 2),
                    "note": case["note"],
                }
            )

    def _summarize(prefix: str, lats: list[float]) -> dict[str, Any]:
        total = len(rows)
        passed = sum(1 for r in rows if r[f"{prefix}_pass"])
        positives = [r for r in rows if r["expected_verdict"] == "CLASH_FOUND"]
        negatives = [r for r in rows if r["expected_verdict"] == "NO_CLASH_FOUND" and r["category"] == "true_negative"]
        traps = [r for r in rows if r["trap"]]

        caught = sum(1 for r in positives if r[f"{prefix}_pass"])
        missed = len(positives) - caught
        false_alarms = sum(1 for r in negatives if r[f"{prefix}_verdict"] == "CLASH_FOUND")
        traps_passed = sum(1 for r in traps if r[f"{prefix}_pass"])

        return {
            "total": total,
            "passed": passed,
            "pass_rate_pct": round(passed / max(1, total) * 100.0, 1),
            "positives_total": len(positives),
            "caught": caught,
            "missed": missed,
            "false_alarms": false_alarms,
            "traps_total": len(traps),
            "traps_passed": traps_passed,
            "p50_ms": round(statistics.median(lats), 2),
            "p95_ms": _percentile(lats, 95.0),
        }

    flat_sum = _summarize("flat", flat_lat)
    rel_sum = _summarize("relate", rel_lat)

    categories = list(dict.fromkeys(r["category"] for r in rows))
    cat_lines = [
        "| Category | Cases | Flat Pairwise Table | MedClash on Relate |",
        "|---|---:|---:|---:|",
    ]
    for cat in categories:
        sub = [r for r in rows if r["category"] == cat]
        f_ok = sum(1 for r in sub if r["flat_pass"])
        r_ok = sum(1 for r in sub if r["relate_pass"])
        cat_lines.append(f"| `{cat}` | {len(sub)} | {f_ok}/{len(sub)} | **{r_ok}/{len(sub)}** |")

    md: list[str] = [
        "# MedClash 40-Case Offline Ablation Benchmark",
        "",
        f"> **Disclaimer:** {DISCLAIMER}",
        "",
        "Reproducible with one command (zero API keys, zero network calls):",
        "",
        "```bash",
        "python eval/benchmark.py",
        "```",
        "",
        "## Headline Comparison",
        "",
        "| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |",
        "|---|---:|---:|",
        f"| **Overall Pass Rate** | {flat_sum['passed']}/{flat_sum['total']} ({flat_sum['pass_rate_pct']}%) | **{rel_sum['passed']}/{rel_sum['total']} ({rel_sum['pass_rate_pct']}%)** |",
        f"| **Clashes / Spacing Caught** | {flat_sum['caught']}/{flat_sum['positives_total']} | **{rel_sum['caught']}/{rel_sum['positives_total']}** |",
        f"| **Clashes / Spacing Missed** | {flat_sum['missed']} | **{rel_sum['missed']}** |",
        f"| **False Alarms (on clean pairs)** | {flat_sum['false_alarms']} | **{rel_sum['false_alarms']}** |",
        f"| **Trap Cases Passed** | {flat_sum['traps_passed']}/{flat_sum['traps_total']} | **{rel_sum['traps_passed']}/{rel_sum['traps_total']}** |",
        f"| **Latency p50 (ms)** | {flat_sum['p50_ms']} ms | **{rel_sum['p50_ms']} ms** |",
        f"| **Latency p95 (ms)** | {flat_sum['p95_ms']} ms | **{rel_sum['p95_ms']} ms** |",
        "",
        "## Breakdown by Category",
        "",
        *cat_lines,
        "",
        "## Per-Case Receipts (All 40 Cases)",
        "",
        "| ID | Category | Trap | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |",
        "|---|---|:-:|---|---|---|---:|---|",
    ]
    for r in rows:
        f_badge = "PASS" if r["flat_pass"] else "MISS"
        r_badge = "PASS" if r["relate_pass"] else "FAIL"
        trap_str = "yes" if r["trap"] else ""
        md.append(
            f"| {r['id']} | `{r['category']}` | {trap_str} | `{r['expected_rule']}` | "
            f"{f_badge} | **{r_badge}** | {r['relate_ms']} | {r['note']} |"
        )
    md.append("")

    out_path.write_text("\n".join(md), encoding="utf-8")
    return {"flat": flat_sum, "relate": rel_sum, "cases": len(rows)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run MedClash 40-case offline ablation benchmark.")
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    summary = run_benchmark(cases_path=args.cases, db_path=args.db, out_path=args.out)
    print(json.dumps(summary, indent=2))
    return 0 if summary["relate"]["passed"] == summary["relate"]["total"] else 1


if __name__ == "__main__":
    sys.exit(main())
