"""Pytest suite for MedClash data, build determinism, shared Cypher queries, CLI, and parity."""

from __future__ import annotations

import json
import math
import re
import subprocess
import sys
from pathlib import Path

import pytest
import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
QUERIES_DIR = REPO_ROOT / "queries"
TESTS_DIR = REPO_ROOT / "tests"

if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from build import build as build_db
from medclash.queries import DISCLAIMER, MedClashClient
from medclash.trigram import DIM, trigram_vector


@pytest.fixture(scope="module")
def client() -> MedClashClient:
    return MedClashClient()


def test_graph_scale_and_sourced_edges() -> None:
    """Graph has >= 200 Indian brands and every enzyme/interaction edge carries a source."""
    db = relate.connect(str(DATA_DIR / "medclash.rl"))
    try:
        brand_count = int(next(iter(db.execute("MATCH (b:Brand) RETURN count(b) AS c")))["c"])
        assert brand_count >= 200

        for rel in ("METABOLIZED_BY", "INHIBITS", "INDUCES", "INTERACTS_WITH"):
            missing = int(
                next(
                    iter(
                        db.execute(
                            f"MATCH ()-[r:{rel}]->() "
                            "WHERE r.source IS NULL OR trim(r.source) = '' "
                            "RETURN count(r) AS c"
                        )
                    )
                )["c"]
            )
            assert missing == 0, f"Found {missing} {rel} edges without source citation"
    finally:
        db.close()


def test_demo_household_covers_all_four_clash_types(client: MedClashClient) -> None:
    """Demo household (Grandpa, Mom, Dad) finds >= 1 clash of each type 1-4."""
    rows = client.household_cabinet("")
    by_person: dict[str, list[str]] = {}
    for r in rows:
        by_person.setdefault(str(r["person"]), []).append(str(r["brand_key"]))

    assert {"Grandpa", "Mom", "Dad"} <= set(by_person.keys())

    found_types: set[str] = set()
    for bkeys in by_person.values():
        res = client.check_cabinet(bkeys, [])
        for c in res["clashes"]:
            found_types.add(str(c["clash_type"]))

    expected = {"duplicate_ingredient", "same_class", "enzyme_clash", "direct_interaction"}
    assert expected <= found_types, f"Missing clash types: {expected - found_types}"


def test_safer_swap_returns_zero_clash_candidate(client: MedClashClient) -> None:
    """safer_swap returns alternatives that have zero clash paths with the rest of the cabinet."""
    other_brands = ["ecosprin75", "telma40", "glycomet500", "lasix40"]
    swaps = client.run_query(
        "safer_swap",
        {
            "flagged_brand": "brufen400",
            "brands": [*other_brands, "brufen400"],
            "foods": [],
        },
    )
    assert len(swaps) > 0
    for s in swaps:
        swap_key = str(s["swap_brand_key"])
        recheck = client.check_cabinet([*other_brands, swap_key], [])
        assert recheck["clashes"] == [], (
            f"Swap {swap_key} unexpectedly clashed: {recheck['clashes']}"
        )


def test_find_brand_exact_and_misspelling(client: MedClashClient) -> None:
    """find_brand('dolo') -> Dolo 650 and find_brand('crocine') finds Crocin."""
    dolo_hits = client.find_brand("dolo")
    assert len(dolo_hits) > 0
    assert dolo_hits[0]["name"] == "Dolo 650"

    crocin_hits = client.find_brand("crocine")
    assert len(crocin_hits) > 0
    top_names = [h["name"] for h in crocin_hits[:3]]
    assert any("Crocin" in n for n in top_names), f"Expected Crocin in {top_names}"


def test_build_is_deterministic(tmp_path: Path) -> None:
    """Rebuilding the .rl file twice produces identical counts across all labels and rels."""
    stats1 = build_db(db_path=tmp_path / "run1.rl", write_exports=False)
    stats2 = build_db(db_path=tmp_path / "run2.rl", write_exports=False)
    assert stats1 == stats2
    assert stats1["labels"]["Brand"] >= 260
    assert stats1["relationship_types"]["METABOLIZED_BY"] >= 45
    assert (
        stats1["relationship_types"]["INHIBITS"] + stats1["relationship_types"]["INDUCES"]
    ) >= 20


def test_trigram_examples_match() -> None:
    """queries/trigram_examples.json has 10 examples matching both data/medclash and agent.tools."""
    from agent.tools import trigram_vec as agent_trigram_vec

    examples = json.loads((QUERIES_DIR / "trigram_examples.json").read_text(encoding="utf-8"))
    assert len(examples) == 10
    for ex in examples:
        vec = trigram_vector(ex["text"])
        assert len(vec) == DIM
        norm = math.sqrt(sum(v * v for v in vec))
        assert math.isclose(norm, 1.0, abs_tol=1e-4)
        assert vec == ex["vec"]
        assert agent_trigram_vec(ex["text"]) == ex["vec"]


def test_parity_cases_against_rl(client: MedClashClient) -> None:
    """All 10 cabinets in tests/parity_cases.json produce exact expected_clash_keys."""
    cases = json.loads((TESTS_DIR / "parity_cases.json").read_text(encoding="utf-8"))
    assert len(cases) == 10
    for case in cases:
        res = client.check_cabinet(case["brands"], case.get("foods", []))
        got_keys = sorted(c["clash_key"] for c in res["clashes"])
        assert got_keys == sorted(case["expected_clash_keys"]), (
            f"Mismatch for {case['name']}: got={got_keys}, expected={case['expected_clash_keys']}"
        )


def test_cli_check_and_household_guardrails() -> None:
    """CLI outputs readable paths, mandatory disclaimer, and never uses the word 'safe'."""
    for args in (
        ["-m", "medclash", "check", "Dolo 650", "Sinarest", "--food", "grapefruit"],
        ["-m", "medclash", "household", "Grandpa"],
    ):
        proc = subprocess.run(
            [sys.executable, *args],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            check=True,
        )
        out = proc.stdout
        assert DISCLAIMER in out
        assert re.search(r"\bsafe\b", out, re.IGNORECASE) is None, (
            f"Forbidden word 'safe' in CLI output:\n{out}"
        )
        assert "-[CONTAINS]->" in out


def test_clash_rows_have_explain_severity_and_daily_totals(client: MedClashClient) -> None:
    """Every clash row returns caregiver-friendly explain + severity; Mom crosses 4000 mg/day."""
    # Mom: Dolo 650 (4x/day = 2600 mg) + Sinarest (3x/day = 1500 mg) = 4100 mg/day > 4000 mg/day
    mom = client.check_cabinet(["dolo650", "sinarest", "pan40"], ["alcohol"], person="Mom")
    dup_rows = [c for c in mom["clashes"] if c["clash_type"] == "duplicate_ingredient"]
    assert len(dup_rows) == 1
    dup = dup_rows[0]
    assert dup["total_daily_mg"] == 4100
    assert dup["max_daily_mg"] == 4000
    assert dup["exceeds_max_daily"] is True
    assert dup["severity"] == "major"
    assert "4100" in str(dup["explain"])
    assert "4000" in str(dup["explain"])

    # Alcohol + Paracetamol CYP2E1 enzyme clash
    enz_rows = [c for c in mom["clashes"] if c["clash_type"] == "enzyme_clash"]
    assert any(r["enzyme"] == "CYP2E1" and r["modifier_key"] == "alcohol" for r in enz_rows)

    # Grandpa: Triple whammy (NSAID + ARB + Loop Diuretic) + Aspirin/Ibuprofen
    grandpa = client.check_cabinet(["ecosprin75", "telma40", "glycomet500", "brufen400", "lasix40"], [])
    grandpa_keys = {c["clash_key"] for c in grandpa["clashes"]}
    assert "direct_interaction:brufen400+telma40:ibuprofen+telmisartan" in grandpa_keys
    assert "direct_interaction:brufen400+lasix40:furosemide+ibuprofen" in grandpa_keys

    # Dad + grapefruit covers enzyme_clash (food & drug) + direct_interaction
    dad = client.check_cabinet(["atorva10", "clopilet75", "omez20"], ["grapefruitjuice"])

    all_clashes = mom["clashes"] + grandpa["clashes"] + dad["clashes"]
    assert len(all_clashes) >= 8
    for row in all_clashes:
        assert row.get("severity") in {"major", "moderate"}, f"Bad severity: {row}"
        explain = str(row.get("explain") or "").strip()
        assert len(explain) >= 20, f"Missing/short explain: {row}"
        assert re.search(r"\bsafe\b", explain, re.IGNORECASE) is None, (
            f"Forbidden word 'safe' in explain: {explain}"
        )


def test_famous_indian_brands_and_specific_citations() -> None:
    """All famous Indian household/combo brands exist and zero generic DailyMed homepage URLs remain."""
    db = relate.connect(str(DATA_DIR / "medclash.rl"))
    try:
        brand_keys = {
            str(r["k"]) for r in db.execute("MATCH (b:Brand) RETURN b.key AS k")
        }
        required = [
            "combiflam",
            "saridon",
            "d-coldtotal",
            "vicksaction500advanced",
            "sinarest",
            "crocincoldandflu",
            "dolo650",
            "calpol500",
            "p-250",
            "crocinadvance",
            "meftal-spas",
            "disprin",
            "ecosprin75",
            "zerodolp",
            "nise",
            "nimulid",
            "chestoncold",
            "allegra120",
            "cetzine",
            "okacet10",
            "pan-d",
            "rantac150",
            "telma-h",
            "amlong",
            "glycomet-gp1",
            "thyronorm50",
            "clopilet75",
            "ecosprin-av75",
            "atorva10",
            "rosuvas10",
            "azithral500",
            "augmentin625",
        ]
        missing = [k for k in required if k not in brand_keys]
        assert missing == [], f"Missing famous Indian brands: {missing}"

        generic = int(
            next(
                iter(
                    db.execute(
                        "MATCH ()-[r]->() WHERE r.source = 'https://dailymed.nlm.nih.gov/' RETURN count(r) AS c"
                    )
                )
            )["c"]
        )
        assert generic == 0, f"Found {generic} edges still using generic DailyMed homepage URL"
    finally:
        db.close()


def test_safer_swap_same_class_antiplatelet_and_popularity(client: MedClashClient) -> None:
    """Task 5 regressions: same-class Statin swap works, Ecosprin 75 <-> Paracetamol never cross-swap, popular brands first."""
    # 1. Same-class swap: Dad + Atorva 10 + Grapefruit juice -> Rosuvas 10
    statin_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "atorva10", "brands": ["atorva10"], "foods": ["grapefruitjuice"]},
    )
    statin_names = [str(r["swap_brand"]) for r in statin_swaps]
    assert "Rosuvas 10" in statin_names, f"Expected Rosuvas 10 in {statin_names}"

    # 2. Never suggest Ecosprin 75 (low-dose cardiac antiplatelet) for Dolo 650 (fever/pain)
    dolo_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "dolo650", "brands": ["dolo650", "sinarest"], "foods": []},
    )
    dolo_swap_keys = {str(r["swap_brand_key"]) for r in dolo_swaps}
    assert "ecosprin75" not in dolo_swap_keys
    assert "ecosprin150" not in dolo_swap_keys
    assert "ecosprin-av75" not in dolo_swap_keys

    # 3. Never suggest Paracetamol for Ecosprin 75 (low-dose cardiac antiplatelet)
    ecosprin_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "ecosprin75", "brands": ["ecosprin75", "brufen400"], "foods": []},
    )
    ecosprin_ings = {str(r["ingredient"]) for r in ecosprin_swaps}
    assert "Paracetamol" not in ecosprin_ings, f"Paracetamol suggested for Ecosprin 75: {ecosprin_swaps}"

    # 4. Popularity & diversity: Brufen swap surfaces recognizable household brands first, <=2 per ingredient
    brufen_swaps = client.run_query(
        "safer_swap",
        {
            "flagged_brand": "brufen400",
            "brands": ["ecosprin75", "telma40", "glycomet500", "lasix40", "brufen400"],
            "foods": [],
        },
    )
    assert len(brufen_swaps) > 0
    assert brufen_swaps[0]["swap_brand"] in {"Calpol 500", "Crocin Advance", "Dolo 650"}
    by_ing: dict[str, int] = {}
    for row in brufen_swaps:
        ing = str(row["ingredient"])
        by_ing[ing] = by_ing.get(ing, 0) + 1
    assert all(cnt <= 2 for cnt in by_ing.values()), f"More than 2 brands per ingredient: {by_ing}"


def test_grandpa_does_not_pretake_brufen_and_keeps_strong_clashes(client: MedClashClient) -> None:
    """Task 6: Grandpa does not pre-take Brufen 400, yet still has >=3 clashes including triple whammy."""
    rows = client.household_cabinet("Grandpa")
    bkeys = [str(r["brand_key"]) for r in rows]
    assert "brufen400" not in bkeys
    assert "voveran50" in bkeys
    res = client.check_cabinet(bkeys, [])
    assert len(res["clashes"]) >= 3


def test_uniqueness_constraints_reject_duplicates(tmp_path: Path) -> None:
    """Task 7: Uniqueness constraints on Brand.key, Ingredient.key, Enzyme.name, Person.name reject duplicates."""
    db_path = tmp_path / "constraints.rl"
    build_db(db_path=db_path, write_exports=False)
    db = relate.connect(str(db_path))
    try:
        for cypher in (
            "CREATE (:Brand {key: 'dolo650', name: 'Duplicate Dolo'})",
            "CREATE (:Ingredient {key: 'paracetamol', name: 'Duplicate Paracetamol'})",
            "CREATE (:Enzyme {name: 'CYP3A4'})",
            "CREATE (:Person {name: 'Grandpa', age: 72})",
        ):
            with pytest.raises(Exception, match=r"Constraint|unique|Unique"):
                db.execute(cypher)
    finally:
        db.close()


def test_hybrid_fulltext_and_vector_search(client: MedClashClient) -> None:
    """Task 7: Hybrid FULLTEXT (brand_ft) + VECTOR (brand_vec) search works for exact, manufacturer, and typo queries."""
    exact_hits = client.find_brand("Dolo 650")
    assert len(exact_hits) > 0
    assert exact_hits[0]["name"] == "Dolo 650"

    typo_hits = client.find_brand("crocine")
    assert any("Crocin" in str(h["name"]) for h in typo_hits[:3])

    mfg_hits = client.find_brand("Micro Labs")
    assert len(mfg_hits) > 0
    assert any("Micro Labs" in str(h.get("manufacturer", "")) for h in mfg_hits)


def test_blocked_escape_rule_and_demo_household(client: MedClashClient) -> None:
    """Verify blocked_escape.cypher requires >=2 CYP enzymes all inhibited (no 1-enzyme overlap)."""
    # Multi-enzyme case: Nexito 5 (Escitalopram: CYP2C19 + CYP3A4) blocked by Omez 20 (CYP2C19) + Claribid 500 (CYP3A4)
    blocked = client.blocked_escape(["nexito5", "omez20", "claribid500"], [])
    assert any(
        r["brand1_key"] == "nexito5" and int(r["enzyme_count"]) == 2 and r["severity"] == "major"
        for r in blocked
    ), f"Expected Nexito 5 multi-enzyme blocked_escape, got: {blocked}"

    # Remove Omez 20 -> CYP2C19 escape route is open, so Nexito 5 must NOT be flagged
    partial = client.blocked_escape(["nexito5", "claribid500"], [])
    assert not any(r["brand1_key"] == "nexito5" for r in partial), (
        f"Nexito 5 should have open CYP2C19 escape route: {partial}"
    )

    # Single-enzyme case: Atorva 10 (CYP3A4 only) + Grapefruit juice must NOT duplicate enzyme_clash
    dad_rows = client.household_cabinet("Dad")
    dad_brands = [str(r["brand_key"]) for r in dad_rows]
    dad_single = client.blocked_escape(dad_brands, ["grapefruitjuice"])
    assert not any(r["brand1_key"] == "atorva10" for r in dad_single)

    # Demo household + multi-enzyme drug: Dad + Nexito 5 + Grapefruit juice blocks BOTH CYP2C19 (Omez 20) & CYP3A4 (Grapefruit)
    dad_multi = client.blocked_escape([*dad_brands, "nexito5"], ["grapefruitjuice"])
    assert any(
        r["brand1_key"] == "nexito5" and int(r["enzyme_count"]) == 2 for r in dad_multi
    ), f"Expected Nexito 5 multi-enzyme blocked_escape with Dad + grapefruit: {dad_multi}"
    for row in dad_multi:
        explain = str(row.get("explain") or "")
        assert len(explain) >= 20
        assert re.search(r"\bsafe\b", explain, re.IGNORECASE) is None

    # Omez 20 acidity swaps rank Facid 20 / Pan 40 ahead of withdrawn Ranitidine (Rantac 150)
    acidity_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "omez20", "brands": ["atorva10", "clopilet75", "omez20"], "foods": []},
    )
    swap_keys = [str(r["swap_brand_key"]) for r in acidity_swaps]
    assert len(swap_keys) > 0
    assert swap_keys[0] in {"facid20", "pan40"}, f"Expected Facid 20 or Pan 40 first, got {swap_keys}"


def test_fresh_build_matches_committed_stats_json(tmp_path: Path) -> None:
    """A fresh build from an empty .rl path produces the exact committed data/export/stats.json."""
    committed_stats = json.loads(
        (DATA_DIR / "export" / "stats.json").read_text(encoding="utf-8")
    )
    fresh_db = tmp_path / "fresh_medclash.rl"
    assert not fresh_db.exists()
    fresh_stats = build_db(db_path=fresh_db, write_exports=False)
    assert fresh_stats == committed_stats, (
        f"Fresh build stats diverged from data/export/stats.json:\n"
        f"fresh={fresh_stats}\ncommitted={committed_stats}"
    )


def test_push_to_neo4j_dry_run_matches_stats() -> None:
    """scripts/push_to_neo4j.py --dry-run matches exact live graph node/rel counts with no hard-coding."""
    import importlib.util

    import relate

    script_path = REPO_ROOT / "scripts" / "push_to_neo4j.py"
    spec = importlib.util.spec_from_file_location("push_to_neo4j", script_path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    payload = mod.extract_from_relate(DATA_DIR / "medclash.rl")

    # Compute exact expected counts directly from the live .rl graph (no hard-coded numbers)
    db = relate.connect(str(DATA_DIR / "medclash.rl"), read_only=True)
    try:
        expected_nodes = int(next(iter(db.execute("MATCH (n) RETURN count(n) AS c")))["c"])
        expected_brands = int(next(iter(db.execute("MATCH (b:Brand) RETURN count(b) AS c")))["c"])
        expected_rels_by_export = {}
        for rel_name, query, _merge in mod.REL_EXPORTS:
            expected_rels_by_export[rel_name] = len(list(db.execute(query)))
    finally:
        db.close()

    assert payload["summary"]["total_nodes"] == expected_nodes
    assert payload["summary"]["node_counts"]["Brand"] == expected_brands
    assert payload["summary"]["relationship_counts"] == expected_rels_by_export
    assert payload["summary"]["total_relationships"] == sum(expected_rels_by_export.values())


def test_ten_medicine_cabinet_and_empty_household_stress(client: MedClashClient) -> None:
    """Verify 10-medicine + food check completes quickly with clashes and unknown household is empty."""
    import time

    ten_brands = [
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
    t0 = time.perf_counter()
    res = client.check_cabinet(ten_brands, ["grapefruitjuice"])
    elapsed = time.perf_counter() - t0
    assert len(res["clashes"]) >= 15
    assert elapsed < 5.0
    assert client.household_cabinet("Nobody") == []


def test_five_realistic_indian_clinical_cabinets(client: MedClashClient) -> None:
    """Verify all 5 guideline-backed Indian family cabinets surface expected clinical clashes."""
    fixture_path = REPO_ROOT / "tests" / "fixtures" / "real_cabinets.json"
    data = json.loads(fixture_path.read_text(encoding="utf-8"))
    cabinets = data["cabinets"]
    assert len(cabinets) == 5

    for cab in cabinets:
        res = client.check_cabinet(cab["brands"], cab["foods"])
        clashes = res["clashes"]
        assert len(clashes) >= cab["expected_min_clashes"], (
            f"{cab['id']} returned {len(clashes)} clashes, expected >= {cab['expected_min_clashes']}"
        )
        # Verify every required interacting brand pair is flagged
        found_pairs = {
            frozenset({str(c.get("brand1_key", "")), str(c.get("brand2_key", "") or c.get("modifier_key", ""))})
            for c in clashes
        }
        for b1, b2 in cab["required_pairs"]:
            assert frozenset({b1, b2}) in found_pairs, (
                f"{cab['id']} missed required pair ({b1}, {b2}); got {found_pairs}"
            )
        for c in clashes:
            assert str(c.get("source", "")).startswith("http"), f"Missing source URL in {c}"
            explain = str(c.get("explain", ""))
            assert re.search(r"\bsafe\b", explain, re.IGNORECASE) is None


def test_spacing_rules_and_cli(client: MedClashClient, capsys: pytest.CaptureFixture[str]) -> None:
    """Verify SPACE_APART drug-drug and drug-food rules via queries/spacing.cypher and CLI."""
    from medclash.__main__ import main as cli_main

    # Levothyroxine + Omeprazole (4h) + Dairy (4h) + Chai/caffeine (1h)
    rows = client.spacing(["thyronorm50", "omez20"], ["milk", "chai"])
    assert len(rows) == 3
    hours_by_pair = {frozenset({r["brand1_key"], r["other_key"]}): int(r["hours"]) for r in rows}
    assert hours_by_pair[frozenset({"thyronorm50", "omez20"})] == 4
    assert hours_by_pair[frozenset({"thyronorm50", "dairy"})] == 4
    assert hours_by_pair[frozenset({"thyronorm50", "caffeine"})] == 1
    for r in rows:
        assert str(r["source"]).startswith("http")
        assert "SPACE_APART" in r["path_str"]
        assert re.search(r"\bsafe\b", str(r["explain"]), re.IGNORECASE) is None

    # Ciprofloxacin + Dairy (2h) via CLI
    code = cli_main(["spacing", "Ciplox 500", "--food", "curd"])
    assert code == 0
    out = capsys.readouterr().out
    assert "SPACE APART >= 2h" in out
    assert "Ciplox 500" in out
    assert "Information only, not medical advice" in out


def test_indian_diet_food_interactions(client: MedClashClient) -> None:
    """Verify Indian diet interactions (palak/warfarin, alcohol/paracetamol+metformin, chai/cipro, dairy/cipro)."""
    # Palak (leafygreens) + Warfarin
    palak_warf = client.food_interactions(["warf5"], ["palak"])
    assert any(r["food_key"] == "leafygreens" and r["severity"] == "major" for r in palak_warf)

    # Alcohol + Dolo 650 (Paracetamol) + Glycomet 500 (Metformin)
    alc = client.food_interactions(["dolo650", "glycomet500"], ["alcohol"])
    assert len(alc) == 2
    assert all(r["severity"] == "major" for r in alc)

    # Chai (caffeine) + Dairy + Ciplox 500 (Ciprofloxacin)
    cipro = client.food_interactions(["ciplox500"], ["chai", "milk"])
    assert {r["food_key"] for r in cipro} == {"caffeine", "dairy"}
    for r in palak_warf + alc + cipro:
        assert str(r["source"]).startswith("http")
        assert re.search(r"\bsafe\b", str(r["explain"]), re.IGNORECASE) is None


def test_every_clash_edge_has_severity_evidence_and_source(client: MedClashClient) -> None:
    """Verify every clash/enzyme/spacing edge in medclash.rl has severity, evidence_level, and an HTTP source URL."""
    allowed_evidence = {
        "FDA Boxed Warning / Contraindicated",
        "FDA Safety Communication",
        "NIH NCCIH",
        "NIH MedlinePlus",
        "NHS (UK)",
        "FDA Drug Label (DailyMed)",
        "EMA / MHRA / UK EMC SmPC",
        "FDA CYP Table (Regulatory)",
        "FDA / Regulatory Class Guidance",
    }
    db = relate.connect(str(DATA_DIR / "medclash.rl"), read_only=True)
    try:
        edge_queries = [
            (
                "INTERACTS_WITH",
                "MATCH ()-[r:INTERACTS_WITH]->() RETURN r.severity AS severity, r.evidence_level AS evidence_level, r.source AS source",
            ),
            (
                "METABOLIZED_BY",
                "MATCH ()-[r:METABOLIZED_BY]->() RETURN 'info' AS severity, r.evidence_level AS evidence_level, r.source AS source",
            ),
            (
                "INHIBITS",
                "MATCH ()-[r:INHIBITS]->() RETURN r.strength AS severity, r.evidence_level AS evidence_level, r.source AS source",
            ),
            (
                "INDUCES",
                "MATCH ()-[r:INDUCES]->() RETURN r.strength AS severity, r.evidence_level AS evidence_level, r.source AS source",
            ),
            (
                "SPACE_APART",
                "MATCH ()-[r:SPACE_APART]->() RETURN r.severity AS severity, r.evidence_level AS evidence_level, r.source AS source",
            ),
        ]
        total_edges = 0
        for rel_name, cypher in edge_queries:
            rows = list(db.execute(cypher))
            assert len(rows) > 0, f"No {rel_name} edges found"
            total_edges += len(rows)
            for idx, row in enumerate(rows):
                assert row["severity"] and str(row["severity"]).strip(), f"{rel_name}[{idx}] missing severity"
                assert row["evidence_level"] in allowed_evidence, (
                    f"{rel_name}[{idx}] invalid/missing evidence_level: {row['evidence_level']!r}"
                )
                assert str(row["source"] or "").startswith("http"), (
                    f"{rel_name}[{idx}] missing HTTP source URL: {row['source']!r}"
                )
        assert total_edges >= 140
    finally:
        db.close()

    # Also verify live clash, food, and spacing queries return evidence_level, severity, and source
    res = client.check_cabinet(
        ["dolo650", "sinarest", "ecosprin75", "brufen400", "clopilet75", "omez20", "atorva10", "claribid500"],
        ["grapefruitjuice"],
    )
    assert len(res["clashes"]) >= 6
    for c in res["clashes"]:
        assert c.get("severity") in {"major", "moderate", "minor"}, f"Missing severity in {c}"
        assert c.get("evidence_level") in allowed_evidence, f"Missing evidence_level in {c}"
        assert str(c.get("source", "")).startswith("http"), f"Missing source URL in {c}"

    foods = client.food_interactions(["warf5", "ciplox500"], ["palak", "chai"])
    assert len(foods) >= 2
    for f_row in foods:
        assert f_row.get("severity") in {"major", "moderate", "minor"}
        assert f_row.get("evidence_level") in allowed_evidence
        assert str(f_row.get("source", "")).startswith("http")

    sp = client.spacing(["thyronorm50", "shelcal500"], ["milk"])
    assert len(sp) >= 2
    for s_row in sp:
        assert s_row.get("severity") in {"major", "moderate", "minor"}
        assert s_row.get("evidence_level") in allowed_evidence
        assert str(s_row.get("source", "")).startswith("http")


def test_safer_swap_excludes_opioids_and_withdrawn_drugs(client: MedClashClient) -> None:
    """safer_swap must NEVER suggest Tramadol (Tramazac 50 / Ultracet), withdrawn Ranitidine (Rantac 150), or Nimesulide."""
    forbidden_brands = {"tramazac50", "ultracet", "rantac150", "zinetac150", "nise100", "nimulid", "alprax025", "domstal"}
    forbidden_ings = {"Tramadol", "Ranitidine", "Nimesulide", "Alprazolam", "Domperidone", "Amitriptyline", "Digoxin", "Warfarin", "Pioglitazone"}

    # 1. Grandpa + Brufen 400 (pain swap must NOT suggest Tramazac 50 / Ultracet / Nise 100)
    grandpa_keys = [r["brand_key"] for r in client.household_cabinet("Grandpa")]
    pain_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "brufen400", "brands": [*grandpa_keys, "brufen400"], "foods": []},
    )
    for row in pain_swaps:
        assert row["swap_brand_key"] not in forbidden_brands, f"Forbidden pain swap suggested: {row}"
        assert row["ingredient"] not in forbidden_ings, f"Forbidden ingredient suggested: {row}"

    # 2. Omez 20 + Clopilet 75 (acidity swap must NOT suggest FDA-withdrawn Rantac 150 / Ranitidine)
    acid_swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "omez20", "brands": ["omez20", "clopilet75"], "foods": []},
    )
    assert len(acid_swaps) >= 1
    for row in acid_swaps:
        assert row["swap_brand_key"] not in forbidden_brands, f"Forbidden acidity swap suggested: {row}"
        assert row["ingredient"] not in forbidden_ings, f"Forbidden ingredient suggested: {row}"


def test_excluded_brands_never_suggested_for_any_person(client: MedClashClient) -> None:
    """Tramazac 50 (opioid) and Rantac 150 (withdrawn ranitidine) must never be swap suggestions."""
    all_people = [r["person"] for r in client.execute_read_only("MATCH (p:Person) RETURN p.name AS person")]
    assert all_people
    for person in all_people:
        cabinet = [r["brand_key"] for r in client.household_cabinet(person)]
        for flagged in cabinet:
            rows = client.run_query("safer_swap", {"flagged_brand": flagged, "brands": cabinet, "foods": []})
            for row in rows:
                assert row["swap_brand_key"] not in {"tramazac50", "rantac150"}, (person, row)
                assert row["ingredient"] not in {"Tramadol", "Ranitidine"}, (person, row)


def test_safer_swap_never_suggests_same_class_as_culprit(client: MedClashClient) -> None:
    """Voveran 50 (diclofenac) clashes with Telma 40 (telmisartan): NSAIDs blunt ARBs as a class,
    so no other NSAID (ibuprofen, naproxen, aceclofenac, aspirin...) may be offered as the swap."""
    swaps = client.run_query(
        "safer_swap",
        {"flagged_brand": "voveran50", "brands": ["voveran50", "telma40"], "foods": []},
    )
    assert swaps, "expected at least one non-NSAID alternative"
    classes = {str(r["drug_class"]) for r in swaps}
    assert "NSAID" not in classes, f"same-class swap leaked: {[(r['swap_brand'], r['drug_class']) for r in swaps]}"


def test_no_dead_fda_urls_and_valid_enzymes_csv() -> None:
    """None of the 5 dead FDA URLs from CLAIMS-AUDIT remain, and every enzymes.csv row is well-formed."""
    import csv

    from build import ENZYMES

    dead_frags = (
        "fda-drug-safety-communication-reduced-effectiveness-plavix-clopidogrel-patients-who-are-poor",
        "information-healthcare-professionals-concomitant-use-ibuprofen-and-aspirin",
        "fda-drug-safety-communication-nsaid",
        "fda-drug-safety-communication-fda-warns-about-serious-risks-and-death-when-combining-opioid-pain-or",
        "fda-warns-about-serious-breathing-problems-seizure-and-nerve-pain-medicines-gabapentin-neurontin",
    )
    for db_name in ("medclash.rl", "medclash-us.rl"):
        db = relate.connect(str(DATA_DIR / db_name), read_only=True)
        try:
            sources = [str(r["s"]) for r in db.execute("MATCH ()-[r]->() WHERE r.source IS NOT NULL RETURN DISTINCT r.source AS s")]
            for src in sources:
                for frag in dead_frags:
                    assert frag not in src, f"Dead FDA URL fragment {frag} found in {db_name}: {src}"
        finally:
            db.close()

    with open(DATA_DIR / "curated" / "enzymes.csv", encoding="utf-8", newline="") as fh:
        for idx, row in enumerate(csv.DictReader(fh), start=2):
            assert row["rel_type"] in {"METABOLIZED_BY", "INHIBITS", "INDUCES"}, f"Bad rel_type at line {idx}: {row}"
            assert row["enzyme"] in ENZYMES, f"Unknown enzyme at line {idx}: {row}"
            assert str(row["source"]).startswith("http"), f"Bad source at line {idx}: {row}"


def test_us_nyquil_contains_doxylamine_and_catches_unisom_duplicate() -> None:
    """US NyQuil Cold & Flu and NyQuil Severe include doxylamine (6.25 mg) and flag duplicate with Unisom SleepTabs."""
    us_client = MedClashClient(db_path=DATA_DIR / "medclash-us.rl")
    rows = us_client.execute_read_only(
        "MATCH (b:Brand)-[c:CONTAINS]->(i:Ingredient {key: 'doxylamine'}) "
        "WHERE b.key IN ['nyquilcoldflu', 'nyquilseverecoldflu'] "
        "RETURN b.key AS bk, c.mg AS mg ORDER BY b.key"
    )
    assert [(r["bk"], float(r["mg"])) for r in rows] == [
        ("nyquilcoldflu", 6.25),
        ("nyquilseverecoldflu", 6.25),
    ]

    res = us_client.check_cabinet(["nyquilseverecoldflu", "unisomsleeptabs25"], [])
    keys = {c["clash_key"] for c in res["clashes"]}
    assert "duplicate_ingredient:nyquilseverecoldflu+unisomsleeptabs25:doxylamine" in keys


def test_blocked_escape_prodrug_activation_vs_clearance(client: MedClashClient) -> None:
    """Blocked prodrugs report activation_blocked (may not work, never build up); non-prodrugs still say build up."""
    # Graph nodes carry the curated prodrug boolean
    flags = {
        str(r["k"]): bool(r["p"])
        for r in client.execute_read_only(
            "MATCH (i:Ingredient) WHERE i.key IN ['clopidogrel', 'codeine', 'tramadol', 'omeprazole', 'escitalopram'] "
            "RETURN i.key AS k, i.prodrug AS p"
        )
    }
    assert flags == {
        "clopidogrel": True,
        "codeine": True,
        "tramadol": True,
        "omeprazole": False,
        "escitalopram": False,
    }

    # Prodrug (India): Clopilet 75 (clopidogrel: CYP2C19 + CYP3A4) + Omez 20 (omeprazole: CYP2C19) + Amlong (CYP3A4)
    in_rows = client.blocked_escape(["clopilet75", "omez20", "amlong"], [])
    clop_in = [r for r in in_rows if r["brand1_key"] == "clopilet75"]
    assert len(clop_in) == 1, f"Expected Clopilet 75 blocked_escape, got: {in_rows}"
    assert clop_in[0]["direction"] == "activation_blocked"
    assert clop_in[0]["severity"] == "major"
    explain_in = str(clop_in[0]["explain"]).lower()
    assert "build up" not in explain_in
    assert "may not be turned into its active form, so it may not work" in explain_in
    assert re.search(r"\bsafe\b", explain_in) is None

    # Prodrug (US "Open that shelf"): Plavix 75 + Prilosec OTC 20 + Norvasc 5
    us_client = MedClashClient(db_path=DATA_DIR / "medclash-us.rl")
    us_rows = us_client.blocked_escape(["plavix75", "prilosecotc20", "norvasc5"], [])
    clop_us = [r for r in us_rows if r["brand1_key"] == "plavix75"]
    assert len(clop_us) == 1, f"Expected Plavix 75 blocked_escape, got: {us_rows}"
    assert clop_us[0]["direction"] == "activation_blocked"
    assert clop_us[0]["severity"] == "major"
    assert "build up" not in str(clop_us[0]["explain"]).lower()
    assert "may not be turned into its active form, so it may not work" in str(clop_us[0]["explain"]).lower()

    # Non-prodrug: Nexito 5 (escitalopram) + Omez 20 + Claribid 500 still says build up
    non_prodrug = client.blocked_escape(["nexito5", "omez20", "claribid500"], [])
    esc = [r for r in non_prodrug if r["brand1_key"] == "nexito5"]
    assert len(esc) == 1, f"Expected Nexito 5 blocked_escape, got: {non_prodrug}"
    assert esc[0]["direction"] == "clearance_blocked"
    assert esc[0]["severity"] == "major"
    assert "build up" in str(esc[0]["explain"]).lower()
