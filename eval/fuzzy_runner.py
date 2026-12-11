"""Run `eval/fuzzy_cases.jsonl` through `MedClashClient.resolve_brand_key` and report accuracy.

This set (typos, spoken numbers, partial strip text, Devanagari/Telugu phonetic) is separate
from the blind held-out v2 set and says nothing about it. Cases with `expected: null` check
that a wrong or ambiguous name stays "not checked". Usage: `python eval/fuzzy_runner.py [--out FILE]`.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "data"))

from medclash.queries import MedClashClient

DEFAULT_CASES = Path(__file__).resolve().parent / "fuzzy_cases.jsonl"


def load_cases(path: Path) -> list[dict]:
    """Read one JSON case per non-empty line."""
    return [json.loads(ln) for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]


def run_cases(cases: list[dict]) -> list[dict]:
    """Resolve every typed name; each result carries `ok` (matched the expected key or None)."""
    clients: dict[str, MedClashClient] = {}
    results = []
    for case in cases:
        client = clients.setdefault(case["country"], MedClashClient(country=case["country"]))
        got = client.resolve_brand_key(case["typed"])
        results.append({**case, "got": got, "ok": got == case["expected"]})
    return results


def format_report(results: list[dict]) -> str:
    """Markdown summary: overall accuracy and every failure."""
    passed = sum(r["ok"] for r in results)
    lines = [f"Fuzzy-name set: **{passed}/{len(results)}** ({passed / len(results):.0%})", ""]
    for r in results:
        if not r["ok"]:
            lines.append(f"- FAIL {r['id']} ({r['kind']}): typed {r['typed']!r}, expected {r['expected']}, got {r['got']}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    """CLI entry point; exit code 0 always (this is a measurement, not a gate)."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--out", type=Path, default=None)
    args = parser.parse_args(argv)
    report = format_report(run_cases(load_cases(args.cases)))
    if args.out:
        args.out.write_text(report + "\n", encoding="utf-8")
    sys.stdout.buffer.write((report + "\n").encode("utf-8"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
