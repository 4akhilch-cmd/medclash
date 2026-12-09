"""Measure TOON vs JSON byte and token savings on MedClash queries and agent LLM context.

Runs two real benchmarks against `data/medclash.rl`:
  1. Relate CLI native `--toon` vs `--json` across 5 Cypher queries.
  2. `agent/ask.py` caregiver LLM context (`format_evidence_toon` vs JSON) across 4 questions.

Writes a reproducible markdown report to `agent/TOON_BENCHMARK.md`.

Usage:
    python scripts/benchmark_toon.py [--db PATH] [--out PATH]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.ask import answer_offline, build_evidence_payload
from agent.mcp_smoke import find_relate_binary, resolve_db
from agent.tools import DISCLAIMER, MedClashTools
from agent.toon import compare_json_vs_toon, estimate_tokens

DEFAULT_OUT = REPO_ROOT / "agent" / "TOON_BENCHMARK.md"

CLI_BENCHMARK_QUERIES: list[tuple[str, str]] = [
    (
        "Household cabinets (all members)",
        "MATCH (p:Person)-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) "
        "RETURN p.name AS person, b.name AS brand, i.name AS ingredient, c.mg AS mg, t.dose AS dose "
        "ORDER BY person, brand LIMIT 50",
    ),
    (
        "Top 50 popular Indian brands",
        "MATCH (b:Brand)-[c:CONTAINS]->(i:Ingredient) "
        "RETURN b.name AS brand, b.manufacturer AS manufacturer, i.name AS ingredient, c.mg AS mg "
        "ORDER BY coalesce(b.popular, 0) DESC, b.name ASC LIMIT 50",
    ),
    (
        "All CYP enzyme metabolic edges",
        "MATCH (i:Ingredient)-[m:METABOLIZED_BY]->(e:Enzyme) "
        "RETURN i.name AS ingredient, e.name AS enzyme, m.role AS role, m.source AS source "
        "ORDER BY ingredient, enzyme LIMIT 100",
    ),
    (
        "Direct drug-drug interactions",
        "MATCH (a:Ingredient)-[ix:INTERACTS_WITH]->(b:Ingredient) "
        "RETURN a.name AS drug_a, b.name AS drug_b, ix.severity AS severity, ix.effect AS effect "
        "ORDER BY severity, drug_a LIMIT 100",
    ),
    (
        "Grandpa clash paths + sources",
        "MATCH (p:Person {name: 'Grandpa'})-[:TAKES]->(b1:Brand)-[:CONTAINS]->(i1:Ingredient)"
        "-[ix:INTERACTS_WITH]-(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)<-[:TAKES]-(p) "
        "WHERE b1.key < b2.key "
        "RETURN b1.name AS brand1, i1.name AS ing1, b2.name AS brand2, i2.name AS ing2, "
        "ix.severity AS severity, ix.effect AS effect, ix.source AS source LIMIT 25",
    ),
]

AGENT_QUESTIONS: list[str] = [
    "Can Grandpa take Brufen for knee pain?",
    "Check Mom's medicines",
    "Can Dad have grapefruit juice with Atorva 10?",
    "Can I take Omez 20 and Clopilet 75 together?",
]


def _run_relate_cli(relate_bin: str, db_path: Path, mode_flag: str, cypher: str) -> str:
    cmd = [
        relate_bin,
        "query",
        "--database",
        str(db_path),
        "--read-only",
        "--safe",
        mode_flag,
        cypher,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, check=True, encoding="utf-8")
    # Strip any trailing timings/planCache metadata lines to measure pure row payload fairly
    out = proc.stdout.strip()
    if mode_flag == "--json":
        parsed = json.loads(out)
        return json.dumps(parsed.get("data", parsed), ensure_ascii=False, separators=(",", ":"))
    # For TOON, keep only the `rows[...]` block (before `timings:`)
    lines = out.splitlines()
    kept: list[str] = []
    for ln in lines:
        if ln.startswith("timings:") or ln.startswith("planCache:"):
            break
        if ln.startswith("relate collects anonymous"):
            continue
        kept.append(ln)
    return "\n".join(kept).strip()


def run_benchmark(db_path: Path, out_path: Path) -> dict[str, Any]:
    relate_bin = find_relate_binary()

    cli_results: list[dict[str, Any]] = []
    for label, cypher in CLI_BENCHMARK_QUERIES:
        json_out = _run_relate_cli(relate_bin, db_path, "--json", cypher)
        toon_out = _run_relate_cli(relate_bin, db_path, "--toon", cypher)
        j_tok = estimate_tokens(json_out)
        t_tok = estimate_tokens(toon_out)
        byte_save = round((1.0 - len(toon_out) / max(1, len(json_out))) * 100.0, 1)
        tok_save = round((1.0 - t_tok / max(1, j_tok)) * 100.0, 1)
        cli_results.append(
            {
                "query": label,
                "json_chars": len(json_out),
                "toon_chars": len(toon_out),
                "char_savings_pct": byte_save,
                "json_tokens": j_tok,
                "toon_tokens": t_tok,
                "token_savings_pct": tok_save,
            }
        )

    agent_results: list[dict[str, Any]] = []
    sample_toon = ""
    with MedClashTools(db_path=db_path) as tools:
        for q in AGENT_QUESTIONS:
            grounded = answer_offline(q, tools)
            payload = build_evidence_payload(grounded)
            cmp = compare_json_vs_toon(payload)
            if not sample_toon:
                sample_toon = cmp["toon_text"]
            agent_results.append(
                {
                    "question": q,
                    "clashes": len(payload["clashes"]),
                    "swaps": sum(len(v) for v in payload["swaps"].values()),
                    **{k: v for k, v in cmp.items() if k != "toon_text"},
                }
            )

    tot_cli_j_tok = sum(r["json_tokens"] for r in cli_results)
    tot_cli_t_tok = sum(r["toon_tokens"] for r in cli_results)
    cli_avg_tok_save = round((1.0 - tot_cli_t_tok / max(1, tot_cli_j_tok)) * 100.0, 1)

    tot_ag_pretty_tok = sum(r["json_pretty_tokens"] for r in agent_results)
    tot_ag_compact_tok = sum(r["json_compact_tokens"] for r in agent_results)
    tot_ag_toon_tok = sum(r["toon_tokens"] for r in agent_results)
    ag_save_pretty = round((1.0 - tot_ag_toon_tok / max(1, tot_ag_pretty_tok)) * 100.0, 1)
    ag_save_compact = round((1.0 - tot_ag_toon_tok / max(1, tot_ag_compact_tok)) * 100.0, 1)

    md: list[str] = [
        "# TOON vs JSON Context Benchmark (`data/medclash.rl`)",
        "",
        f"> **Disclaimer:** {DISCLAIMER}",
        "",
        "Measured live by `python scripts/benchmark_toon.py` against `data/medclash.rl`.",
        "`agent/ask.py --gemini` uses TOON (`--context-format toon`, default) to pack verified graph paths and swaps into the LLM prompt with significantly fewer tokens than JSON.",
        "",
        "## 1. Native Relate CLI (`relate query --toon` vs `--json`)",
        "",
        "| Query | Compact JSON chars | TOON chars | Char savings | Compact JSON tokens | TOON tokens | Token savings |",
        "|---|---:|---:|---:|---:|---:|---:|",
    ]
    for r in cli_results:
        md.append(
            f"| {r['query']} | {r['json_chars']:,} | {r['toon_chars']:,} | "
            f"**{r['char_savings_pct']}%** | {r['json_tokens']:,} | {r['toon_tokens']:,} | "
            f"**{r['token_savings_pct']}%** |"
        )
    md.extend(
        [
            f"| **Total across 5 queries** | **{sum(r['json_chars'] for r in cli_results):,}** | "
            f"**{sum(r['toon_chars'] for r in cli_results):,}** | "
            f"**{round((1 - sum(r['toon_chars'] for r in cli_results) / max(1, sum(r['json_chars'] for r in cli_results))) * 100, 1)}%** | "
            f"**{tot_cli_j_tok:,}** | **{tot_cli_t_tok:,}** | **{cli_avg_tok_save}%** |",
            "",
            "## 2. Caregiver Assistant LLM Context (`agent/ask.py --toon` vs JSON)",
            "",
            "| Caregiver Question | Pretty JSON tokens | Compact JSON tokens | TOON tokens | Savings vs Pretty JSON | Savings vs Compact JSON |",
            "|---|---:|---:|---:|---:|---:|",
        ]
    )
    for r in agent_results:
        md.append(
            f"| {r['question']} | {r['json_pretty_tokens']:,} | {r['json_compact_tokens']:,} | "
            f"{r['toon_tokens']:,} | **{r['token_savings_vs_pretty_pct']}%** | "
            f"**{r['token_savings_vs_compact_pct']}%** |"
        )
    md.extend(
        [
            f"| **Total across 4 questions** | **{tot_ag_pretty_tok:,}** | **{tot_ag_compact_tok:,}** | "
            f"**{tot_ag_toon_tok:,}** | **{ag_save_pretty}%** | **{ag_save_compact}%** |",
            "",
            "## 3. Sample TOON Output (`python agent/ask.py --toon \"Can Grandpa take Brufen for knee pain?\"`)",
            "",
            "```text",
            sample_toon,
            "```",
            "",
        ]
    )

    out_path.write_text("\n".join(md), encoding="utf-8")
    return {
        "cli_token_savings_pct": cli_avg_tok_save,
        "agent_token_savings_vs_pretty_pct": ag_save_pretty,
        "agent_token_savings_vs_compact_pct": ag_save_compact,
        "cli_results": cli_results,
        "agent_results": agent_results,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark TOON vs JSON token savings.")
    parser.add_argument("--db", default=None, help="Path to .rl database file")
    parser.add_argument("--out", default=str(DEFAULT_OUT), help="Output markdown report path")
    args = parser.parse_args()

    db_path = resolve_db(args.db)
    summary = run_benchmark(db_path, Path(args.out))
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
