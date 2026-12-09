"""CLI for MedClash: check cabinets or household members against `data/medclash.rl`.

Examples:
    python -m medclash check "Dolo 650" "Sinarest" --food grapefruit
    python -m medclash household Grandpa
    python -m medclash find "crocine"
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .queries import DISCLAIMER, MedClashClient
from .timetable import SLOTS, build_timetable


def _print_result(title: str, result: dict) -> None:
    print(f"\n=== {title} ===")
    print(f"Brands: {', '.join(result['brands']) or '(none)'}")
    if result["foods"]:
        print(f"Foods:  {', '.join(result['foods'])}")

    clashes = result["clashes"]
    has_other = bool(result.get("spacing") or result.get("food_interactions"))
    if not clashes:
        if has_other:
            print("\nNo medicine-to-medicine clash found; see the food and dose-spacing warnings below.")
        else:
            print("\nNo clash found in our data.")
    else:
        print(f"\nFound {len(clashes)} clash(es):")
        for idx, c in enumerate(clashes, start=1):
            ctype = str(c.get("clash_type", "clash")).upper()
            sev = str(c.get("severity") or "").upper()
            sev_tag = f" ({sev})" if sev else ""
            print(f"\n  {idx}. [{ctype}]{sev_tag}")
            if c.get("explain"):
                print(f"     Explain: {c['explain']}")
            elif ctype == "DUPLICATE_INGREDIENT":
                max_mg = c.get("max_daily_mg")
                dose = f"{c.get('mg1')} mg + {c.get('mg2')} mg = {c.get('total_mg')} mg"
                if max_mg:
                    dose += f" (adult max {max_mg} mg/day)"
                print(f"     Detail: {c['ingredient']} appears in both {c['brand1']} and {c['brand2']} ({dose})")
            elif ctype == "SAME_CLASS":
                print(f"     Detail: {c['brand1']} ({c['ingredient1']}) & {c['brand2']} ({c['ingredient2']}) share class {c['drug_class']}")
            elif ctype == "ENZYME_CLASH":
                print(
                    f"     Detail: {c['modifier_brand']} {str(c.get('action', '')).lower()} ({c.get('strength')}) "
                    f"{c['enzyme']}, which metabolizes {c['substrate']} in {c['brand1']}"
                )
            elif ctype == "DIRECT_INTERACTION":
                print(f"     Detail: [{sev}] {c.get('effect')}")
            print(f"     Path:   {c.get('path_str', '')}")
            print(f"     Source: {c.get('source', '')}")

        swaps = result.get("swaps") or {}
        if swaps:
            print("\nAlternatives with no clash found in our data (NOT EXISTS):")
            for fkey, items in swaps.items():
                names = []
                for it in items[:3]:
                    names.append(f"{it['swap_brand']} ({it['ingredient']}, for {it['condition']})")
                print(f"  - Instead of {fkey}: {', '.join(names)}")

    spacing_rows = result.get("spacing") or []
    if spacing_rows:
        print(f"\nDose-spacing guidance ({len(spacing_rows)} rule(s)):")
        for idx, s in enumerate(spacing_rows, start=1):
            print(f"\n  {idx}. [SPACE APART >= {s.get('hours')}h]")
            print(f"     Explain: {s.get('explain', '')}")
            print(f"     Path:   {s.get('path_str', '')}")
            print(f"     Source: {s.get('source', '')}")

    food_rows = result.get("food_interactions") or []
    if food_rows:
        print(f"\nDiet & food warnings ({len(food_rows)} item(s)):")
        for idx, frow in enumerate(food_rows, start=1):
            sev = str(frow.get("severity") or "").upper()
            print(f"\n  {idx}. [FOOD_INTERACTION] ({sev})")
            print(f"     Explain: {frow.get('explain', '')}")
            print(f"     Path:   {frow.get('path_str', '')}")
            print(f"     Source: {frow.get('source', '')}")

    print(f"\nDisclaimer: {DISCLAIMER}\n")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m medclash",
        description="MedClash CLI — family medicine-cabinet clash checker (India + US packs) powered by Relate",
    )
    parser.add_argument("--db", type=Path, default=None, help="Path to medclash.rl")
    parser.add_argument(
        "--country",
        choices=["in", "us"],
        default="in",
        help="Country brand pack to query: 'in' (India, default) or 'us' (United States)",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_check = sub.add_parser("check", help="Check a list of brand names for clashes")
    p_check.add_argument("brands", nargs="+", help="Indian brand names (e.g. 'Dolo 650' 'Sinarest')")
    p_check.add_argument(
        "--food",
        action="append",
        default=[],
        help="Optional food/substance trigger (repeatable, e.g. --food grapefruit)",
    )

    p_hh = sub.add_parser("household", help="Check a household member's cabinet (or 'all')")
    p_hh.add_argument("person", nargs="?", default="", help="Person name (Grandpa, Mom, Dad, or omit for all)")
    p_hh.add_argument("--food", action="append", default=[], help="Optional food/substance trigger")

    p_find = sub.add_parser("find", help="Fuzzy-search Indian medicine brands via trigram vector index")
    p_find.add_argument("query", help="Brand name or misspelling (e.g. 'crocine')")
    p_find.add_argument("--limit", type=int, default=5)

    p_space = sub.add_parser(
        "spacing",
        help="Check cited dose-spacing rules (SPACE_APART) between medicines and Indian diet items",
    )
    p_space.add_argument("brands", nargs="+", help="Indian brand names (e.g. 'Thyronorm 50' 'Omez 20')")
    p_space.add_argument(
        "--food",
        action="append",
        default=[],
        help="Optional food item (e.g. --food dairy --food chai --food palak)",
    )

    p_tt = sub.add_parser(
        "timetable",
        help="Generate a graph-grounded daily pill schedule from TAKES + SPACE_APART + food rules",
    )
    p_tt.add_argument(
        "person",
        nargs="?",
        default="",
        help="Household member name (e.g. Grandpa, Mom, Dad), or omit when using --brands",
    )
    p_tt.add_argument(
        "--brands",
        nargs="+",
        default=[],
        help="Optional explicit list of brand names instead of a household person",
    )

    args = parser.parse_args(argv)
    client = MedClashClient(db_path=args.db, country=args.country)

    if args.cmd == "check":
        resolved: list[str] = []
        for raw in args.brands:
            bkey = client.resolve_brand_key(raw)
            if not bkey:
                print(f"Warning: brand '{raw}' not found in our data.", file=sys.stderr)
            else:
                resolved.append(bkey)
        res = client.check_cabinet(resolved, args.food)
        res["spacing"] = client.spacing(resolved, args.food)
        res["food_interactions"] = client.food_interactions(resolved, args.food)
        _print_result("Cabinet Check", res)
        return 0

    if args.cmd == "spacing":
        resolved_s: list[str] = []
        for raw in args.brands:
            bkey = client.resolve_brand_key(raw)
            if not bkey:
                print(f"Warning: brand '{raw}' not found in our data.", file=sys.stderr)
            else:
                resolved_s.append(bkey)
        rows = client.spacing(resolved_s, args.food)
        print(f"\n=== Dose Spacing Check ===")
        print(f"Brands: {', '.join(resolved_s) or '(none)'}")
        if args.food:
            print(f"Foods:  {', '.join(client.normalize_food_key(f) for f in args.food)}")
        if not rows:
            print("\nNo spacing conflict found in our data.")
        else:
            print(f"\nFound {len(rows)} dose-spacing rule(s):")
            for idx, s in enumerate(rows, start=1):
                print(f"\n  {idx}. [SPACE APART >= {s.get('hours')}h]")
                print(f"     Explain: {s.get('explain', '')}")
                print(f"     Path:   {s.get('path_str', '')}")
                print(f"     Source: {s.get('source', '')}")
        print(f"\nDisclaimer: {DISCLAIMER}\n")
        return 0

    if args.cmd == "household":
        person = "" if args.person.lower() in ("", "all") else args.person
        rows = client.household_cabinet(person)
        if not rows:
            print(f"No household records found for '{args.person}'.")
            print(f"Disclaimer: {DISCLAIMER}")
            return 1
        by_person: dict[str, list[str]] = {}
        for r in rows:
            by_person.setdefault(str(r["person"]), []).append(str(r["brand_key"]))
        for pname, bkeys in by_person.items():
            res = client.check_cabinet(bkeys, args.food)
            _print_result(f"Household Cabinet: {pname}", res)
        return 0

    if args.cmd == "find":
        hits = client.find_brand(args.query, limit=args.limit)
        print(f"\nFuzzy matches for '{args.query}':")
        for h in hits:
            ings = ", ".join(
                f"{i['name']} {i['mg']}mg" for i in (h.get("ingredients") or []) if i.get("name")
            )
            print(f"  - {h['name']} [{h['key']}] (score={float(h['score']):.3f}) — {ings}")
        print(f"\nDisclaimer: {DISCLAIMER}\n")
        return 0

    if args.cmd == "timetable":
        resolved_tt: list[str] = []
        if not args.person and args.brands:
            for raw in args.brands:
                bkey = client.resolve_brand_key(raw)
                if bkey:
                    resolved_tt.append(bkey)
                else:
                    print(f"Warning: brand '{raw}' not found in our data.", file=sys.stderr)
        tt = build_timetable(client, person=args.person, brands=resolved_tt)
        label = args.person or (", ".join(resolved_tt) or "Custom")
        print(f"\n=== Daily Pill Timetable (to discuss with your doctor): {label} ===")
        if tt["empty"]:
            print(f"\nNo medicines found for '{label}'.")
            print(f"\n{tt['disclaimer']}\n")
            return 1
        if not tt["feasible"]:
            print(f"\nIMPOSSIBLE SCHEDULE: {tt['message']}")
            for idx, conf in enumerate(tt["conflicts"], start=1):
                print(f"\n  {idx}. Conflict ({conf['hours']}h required): {conf['brand']} vs {conf['other']}")
                print(f"     Reason: {conf['reason']}")
                print(f"     Path:   {conf['path']}")
                if conf.get("source"):
                    print(f"     Source: {conf['source']}")
            print(f"\n{tt['disclaimer']}\n")
            return 2
        for slot in SLOTS:
            items = tt["slots"].get(slot.key) or []
            if not items:
                continue
            print(f"\n  {slot.label}:")
            for it in items:
                dose_tag = f" ({it['dose']})" if it.get("dose") else ""
                print(f"    - {it['brand_name']}{dose_tag}")
                for r in it["rules"]:
                    print(f"      Rule:   {r['rule']}")
                    print(f"      Path:   {r['path']}")
                    if r.get("source"):
                        print(f"      Source: {r['source']}")
        print(f"\n{tt['disclaimer']}\n")
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
