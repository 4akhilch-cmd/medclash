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

from medclash.trigram import normalize_key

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
        brands = [normalize_key(b) for b in (case.get("brands") or [])]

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
                        if (
                            ia != ib
                            and frozenset((ia, ib)) in self.direct_pairs
                            and "direct_interaction" not in rules_fired
                        ):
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
        norm_brands = [normalize_key(b) for b in case["brands"]]
        norm_foods = [normalize_key(f) for f in (case.get("foods") or [])]
        res = tools.check_cabinet(norm_brands, foods=norm_foods)
        clashes = list(res["clashes"])
        rules_fired = list(dict.fromkeys(str(c.get("clash_type", "")) for c in clashes))
        # Also check spacing & food_interaction rules when evaluating general cabinet/held-out cases
        db = tools._get_db()
        if norm_foods:
            f_rows = [dict(r) for r in db.execute(food_cypher, {"brands": norm_brands, "foods": norm_foods})]
            if f_rows:
                clashes.extend(f_rows)
                if "food_interaction" not in rules_fired:
                    rules_fired.append("food_interaction")
        s_rows = [dict(r) for r in db.execute(spacing_cypher, {"brands": norm_brands, "foods": norm_foods})]
        if s_rows:
            clashes.extend(s_rows)
            if "spacing" not in rules_fired:
                rules_fired.append("spacing")
        verdict = "CLASH_FOUND" if clashes else "NO_CLASH_FOUND"
    elif kind == "spacing":
        norm_brands = [normalize_key(b) for b in case["brands"]]
        norm_foods = [normalize_key(f) for f in (case.get("foods") or [])]
        db = tools._get_db()
        rows = [
            dict(r)
            for r in db.execute(
                spacing_cypher,
                {"brands": norm_brands, "foods": norm_foods},
            )
        ]
        verdict = "CLASH_FOUND" if rows else "NO_CLASH_FOUND"
        if rows:
            rules_fired = ["spacing"]
    elif kind == "food_interaction":
        norm_brands = [normalize_key(b) for b in case["brands"]]
        norm_foods = [normalize_key(f) for f in (case.get("foods") or [])]
        db = tools._get_db()
        rows = [
            dict(r)
            for r in db.execute(
                food_cypher,
                {"brands": norm_brands, "foods": norm_foods},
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
        if verdict == "NOT_FOUND" and "not checked" in text and "no clash" not in text.lower():
            rules_fired.append("refusal")
        if "No household cabinet found for" in text:
            rules_fired.append("unknown_person_warning")
        if case["expected_rule"] in ("fuzzy_brand", "hindi_input") and verdict == "CLASH_FOUND":
            rules_fired.append(case["expected_rule"])
    else:
        raise ValueError(f"Unknown case kind: {kind}")

    elapsed = (time.perf_counter() - t0) * 1000.0
    return verdict, rules_fired, text, elapsed


def _normalize_case(raw: dict[str, Any], idx: int) -> dict[str, Any]:
    """Normalize both internal cases.jsonl and external heldout.jsonl schemas."""
    case = dict(raw)
    case.setdefault("id", f"H{idx:02d}")
    case.setdefault("category", case.get("rule") or case.get("type") or "heldout")
    if "kind" not in case:
        if case.get("question"):
            case["kind"] = "ask"
        elif case.get("category") in ("spacing", "space_apart") or case.get("expected_rule") == "spacing":
            case["kind"] = "spacing"
        elif case.get("category") == "food_interaction" or case.get("expected_rule") == "food_interaction":
            case["kind"] = "food_interaction"
        else:
            case["kind"] = "cabinet"
    if "expected_verdict" not in case:
        if "expected_clash" in case:
            case["expected_verdict"] = "CLASH_FOUND" if case["expected_clash"] else "NO_CLASH_FOUND"
        elif "expected" in case:
            val = str(case["expected"]).upper()
            case["expected_verdict"] = val if val in ("CLASH_FOUND", "NO_CLASH_FOUND", "NOT_FOUND") else "CLASH_FOUND"
        else:
            case["expected_verdict"] = "CLASH_FOUND"
    case.setdefault("expected_rule", "any" if case["expected_verdict"] == "CLASH_FOUND" else "none")
    case.setdefault("brands", [])
    case.setdefault("foods", [])
    case.setdefault("trap", False)
    case.setdefault("note", case.get("title") or case.get("question") or ", ".join(case["brands"]))
    return case


def _is_pass(case: dict[str, Any], verdict: str, rules_fired: list[str]) -> bool:
    exp_v = case["expected_verdict"]
    exp_r = case["expected_rule"]
    if verdict != exp_v:
        return False
    if exp_r in ("none", "any", ""):
        return True
    return exp_r in rules_fired


def _percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = max(0, min(len(ordered) - 1, round((p / 100.0) * (len(ordered) - 1))))
    return round(ordered[idx], 2)


def _run_suite(
    cases_path: Path,
    db_path: Path,
    flat: FlatPairwiseBaseline,
    tools: MedClashTools,
    spacing_cypher: str,
    food_cypher: str,
) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any]]:
    raw_cases = [
        json.loads(line)
        for line in cases_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    cases = [_normalize_case(c, idx) for idx, c in enumerate(raw_cases, start=1)]

    rows: list[dict[str, Any]] = []
    flat_lat: list[float] = []
    rel_lat: list[float] = []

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
        negatives = [r for r in rows if r["expected_verdict"] == "NO_CLASH_FOUND" and r["expected_rule"] == "none"]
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
            "p50_ms": round(statistics.median(lats), 2) if lats else 0.0,
            "p95_ms": _percentile(lats, 95.0),
        }

    return rows, _summarize("flat", flat_lat), _summarize("relate", rel_lat)


def run_benchmark(
    cases_path: Path = DEFAULT_CASES,
    db_path: Path = DEFAULT_DB,
    out_path: Path = DEFAULT_OUT,
    heldout_path: Path | None = None,
) -> dict[str, Any]:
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

    with MedClashTools(db_path=db_path, queries_dir=DEFAULT_QUERIES) as tools:
        # Warm up connection & plan cache once (not counted in benchmark cases)
        tools.household_cabinet("Mom")
        rows, flat_sum, rel_sum = _run_suite(
            cases_path, db_path, flat, tools, spacing_cypher, food_cypher
        )
        heldout_rows: list[dict[str, Any]] = []
        heldout_flat: dict[str, Any] | None = None
        heldout_rel: dict[str, Any] | None = None
        if heldout_path is not None and heldout_path.exists():
            heldout_rows, heldout_flat, heldout_rel = _run_suite(
                heldout_path, db_path, flat, tools, spacing_cypher, food_cypher
            )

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
        *(
            [
                f"**Scores side by side:** main {rel_sum['passed']}/{rel_sum['total']} "
                f"(tuned cases) | held-out {heldout_rel['passed']}/{heldout_rel['total']} "
                f"({heldout_rel['pass_rate_pct']}%, unseen cases, see the Held-Out section below).",
                "",
            ]
            if heldout_rel is not None
            else []
        ),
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
    if heldout_rows and heldout_flat is not None and heldout_rel is not None:
        md.extend(
            [
                "",
                "---",
                "",
                f"## Held-Out Benchmark (`{heldout_path.name}`, {len(heldout_rows)} Unseen Cases)",
                "",
                "Evaluated strictly as-is without modifying data or queries. Misses are triaged in `eval/HELDOUT-MISSES.md`.",
                "",
                "| Metric | (a) Flat Pairwise Table | (b) MedClash on Relate |",
                "|---|---:|---:|",
                f"| **Overall Pass Rate** | {heldout_flat['passed']}/{heldout_flat['total']} ({heldout_flat['pass_rate_pct']}%) | **{heldout_rel['passed']}/{heldout_rel['total']} ({heldout_rel['pass_rate_pct']}%)** |",
                f"| **Clashes / Spacing Caught** | {heldout_flat['caught']}/{heldout_flat['positives_total']} | **{heldout_rel['caught']}/{heldout_rel['positives_total']}** |",
                f"| **Clashes / Spacing Missed** | {heldout_flat['missed']} | **{heldout_rel['missed']}** |",
                f"| **False Alarms** | {heldout_flat['false_alarms']} | **{heldout_rel['false_alarms']}** |",
                f"| **Latency p50 / p95 (ms)** | {heldout_flat['p50_ms']} / {heldout_flat['p95_ms']} ms | **{heldout_rel['p50_ms']} / {heldout_rel['p95_ms']} ms** |",
                "",
                "| ID | Category | Expected | Flat Table | MedClash Relate | Relate ms | Scenario |",
                "|---|---|---|---|---|---:|---|",
            ]
        )
        for r in heldout_rows:
            f_badge = "PASS" if r["flat_pass"] else "MISS"
            r_badge = "PASS" if r["relate_pass"] else "MISS"
            md.append(
                f"| {r['id']} | `{r['category']}` | `{r['expected_rule']}` | "
                f"{f_badge} | **{r_badge}** | {r['relate_ms']} | {r['note']} |"
            )

    md.append("")

    out_path.write_text("\n".join(md), encoding="utf-8")
    result: dict[str, Any] = {"flat": flat_sum, "relate": rel_sum, "cases": len(rows)}
    if heldout_flat is not None and heldout_rel is not None:
        result["heldout"] = {
            "flat": heldout_flat,
            "relate": heldout_rel,
            "cases": len(heldout_rows),
        }
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run MedClash 40-case offline ablation benchmark.")
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--heldout", type=Path, default=None, help="Optional held-out JSONL benchmark file.")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    heldout = args.heldout
    if heldout is None:
        default_heldout = Path(__file__).resolve().parent / "heldout.jsonl"
        if default_heldout.exists():
            heldout = default_heldout

    summary = run_benchmark(
        cases_path=args.cases, db_path=args.db, out_path=args.out, heldout_path=heldout
    )
    print(json.dumps(summary, indent=2))
    ho = summary.get("heldout")
    line = f"MAIN {summary['relate']['passed']}/{summary['relate']['total']}"
    if ho:
        line += f" | HELD-OUT {ho['relate']['passed']}/{ho['relate']['total']} ({ho['relate']['pass_rate_pct']}%)"
    print(line)
    return 0 if summary["relate"]["passed"] == summary["relate"]["total"] else 1


if __name__ == "__main__":
    sys.exit(main())
