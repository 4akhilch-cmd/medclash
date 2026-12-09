"""Generous-budget performance regression tests for MedClash queries and CLI."""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

import pytest
import relate

from medclash.queries import MedClashClient, load_query
from medclash.timetable import build_timetable
from medclash.trigram import trigram_vector

REPO_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = REPO_ROOT / "data" / "medclash.rl"

TEN_BRANDS = [
    "dolo650",
    "sinarest",
    "ecosprin75",
    "brufen400",
    "voveran50",
    "telma40",
    "lasix40",
    "atorva10",
    "clopilet75",
    "omez20",
]
FOODS = ["grapefruitjuice", "dairy", "caffeine"]


def test_all_twelve_named_queries_within_generous_budget() -> None:
    """Every named Cypher query on the full graph must finish well under 500 ms (warm connection)."""
    q_vec = trigram_vector("dolo")
    specs = [
        ("duplicate_ingredient", {"brands": TEN_BRANDS}),
        ("same_class", {"brands": TEN_BRANDS}),
        ("direct_interaction", {"brands": TEN_BRANDS}),
        ("enzyme_clash", {"brands": TEN_BRANDS, "foods": FOODS}),
        ("blocked_escape", {"brands": TEN_BRANDS, "foods": FOODS}),
        ("food_interaction", {"brands": TEN_BRANDS, "foods": FOODS}),
        ("spacing", {"brands": TEN_BRANDS, "foods": FOODS}),
        ("timetable", {"brands": TEN_BRANDS, "foods": FOODS, "person": "Grandpa"}),
        ("safer_swap", {"flagged_brand": TEN_BRANDS[-1], "brands": TEN_BRANDS, "foods": FOODS}),
        ("find_brand", {"vec": q_vec, "limit": 8}),
        ("find_brand_hybrid", {"query": "dolo", "vec": q_vec, "limit": 8}),
        ("household_cabinet", {"person": "Grandpa"}),
    ]
    db = relate.connect(str(DB_PATH), read_only=True)
    try:
        for qname, params in specs:
            cypher = load_query(qname)
            # Warmup once, then time
            list(db.execute(cypher, params))
            t0 = time.perf_counter()
            list(db.execute(cypher, params))
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            assert elapsed_ms < 500.0, f"{qname}.cypher took {elapsed_ms:.1f} ms (budget: 500 ms)"
    finally:
        db.close()


def test_python_api_and_cli_within_generous_budget() -> None:
    """End-to-end 10-medicine Python API and 5-medicine CLI check stay within generous budgets."""
    client = MedClashClient(DB_PATH)

    t0 = time.perf_counter()
    res = client.check_cabinet(TEN_BRANDS, FOODS)
    check_ms = (time.perf_counter() - t0) * 1000.0
    assert len(res["clashes"]) >= 15
    assert check_ms < 5000.0, f"check_cabinet(10) took {check_ms:.1f} ms (budget: 5000 ms)"

    t1 = time.perf_counter()
    tt = build_timetable(client, brands=TEN_BRANDS)
    tt_ms = (time.perf_counter() - t1) * 1000.0
    assert "slots" in tt
    assert tt_ms < 1500.0, f"build_timetable(10) took {tt_ms:.1f} ms (budget: 1500 ms)"

    t2 = time.perf_counter()
    proc = subprocess.run(
        [
            sys.executable,
            "-m",
            "medclash",
            "check",
            "Dolo 650",
            "Sinarest",
            "Ecosprin 75",
            "Brufen 400",
            "Omez 20",
            "--food",
            "grapefruitjuice",
        ],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
    )
    cli_ms = (time.perf_counter() - t2) * 1000.0
    assert proc.returncode == 0, proc.stderr
    assert cli_ms < 10000.0, f"CLI check(5) took {cli_ms:.1f} ms (budget: 10000 ms)"
