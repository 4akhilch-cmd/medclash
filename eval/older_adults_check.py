"""Check MedClash against the medicine pairs geriatric specialists say older adults should avoid.

Reference: American Geriatrics Society 2023 Beers Criteria, Table 5 (drug-drug interactions),
J Am Geriatr Soc 2023;71:2052-2081, doi:10.1111/jgs.18372. We list only which medicines each row
names and expand classes to the medicines MedClash holds. Not reviewed or endorsed by the Society.

Run from the repository root: python eval/older_adults_check.py
"""

from __future__ import annotations

import sys
from itertools import combinations, product
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

ACE_ARB = ["benazepril", "enalapril", "lisinopril", "ramipril"]
ACE_ARB += ["candesartan", "irbesartan", "losartan", "olmesartan", "telmisartan", "valsartan"]
OPIOIDS = ["codeine", "hydrocodone", "morphine", "oxycodone", "tramadol"]
BENZOS = ["alprazolam", "clonazepam", "diazepam", "lorazepam", "temazepam"]
STEROIDS = ["methylprednisolone", "prednisone"]
NSAIDS = ["aspirin", "celecoxib", "diclofenac", "ibuprofen", "meloxicam", "naproxen"]
DRYING = ["amitriptyline", "chlorpheniramine", "cyclobenzaprine", "dicyclomine", "diphenhydramine", "doxylamine"]
DRYING += ["hydroxyzine", "meclizine", "nortriptyline", "oxybutynin"]
WARFARIN = ["amiodarone", "ciprofloxacin", "clarithromycin", "sulfamethoxazole"]
WARFARIN += ["citalopram", "escitalopram", "fluoxetine", "paroxetine", "sertraline"]

ROWS = {
    "Two of: ACE inhibitor, ARB, potassium-sparing water pill": list(combinations([*ACE_ARB, "spironolactone", "triamterene"], 2)),
    "Opioid + benzodiazepine": list(product(OPIOIDS, BENZOS)),
    "Steroid tablets + NSAID": list(product(STEROIDS, NSAIDS)),
    "Opioid + gabapentin or pregabalin": list(product(OPIOIDS, ["gabapentin", "pregabalin"])),
    "Two strongly drying (anticholinergic) medicines": list(combinations(DRYING, 2)),
    "Lithium + ACE inhibitor or ARB": list(product(["lithium"], ACE_ARB)),
    "Lithium + loop water pill": list(product(["lithium"], ["bumetanide", "furosemide", "torasemide"])),
    "Phenytoin + sulfamethoxazole-trimethoprim": [("phenytoin", "sulfamethoxazole")],
    "Theophylline + ciprofloxacin": [("theophylline", "ciprofloxacin")],
    "Warfarin + listed heart, antibiotic and SSRI medicines": list(product(["warfarin"], WARFARIN)),
}
NOT_COVERED = [
    "Theophylline + cimetidine (cimetidine is not in our data)",
    "Non-selective alpha blocker + loop water pill in older women (those alpha blockers are not in our data)",
]

FOUND = """
MATCH (a:Ingredient {key: $a}), (b:Ingredient {key: $b})
RETURN EXISTS { MATCH (a)-[:INTERACTS_WITH]-(b) } AS direct,
       EXISTS { MATCH (a)-[:IN_CLASS]->(:DrugClass)<-[:IN_CLASS]-(b) } AS same_class
"""


def missing_pairs() -> dict[str, list[tuple[str, str]]]:
    """Return, for each row, the pairs the graph holds no warning for."""
    import relate

    db = relate.connect(str(REPO_ROOT / "data" / "medclash.rl"), read_only=True)
    out: dict[str, list[tuple[str, str]]] = {}
    for name, pairs in ROWS.items():
        out[name] = []
        for a, b in pairs:
            row = next(dict(r) for r in db.execute(FOUND, {"a": a, "b": b}))
            if not (row["direct"] or row["same_class"]):
                out[name].append((a, b))
    return out


def main() -> None:
    """Print coverage per row, the total and what is outside our data."""
    missing = missing_pairs()
    total = sum(map(len, ROWS.values()))
    for name, pairs in ROWS.items():
        gaps = missing[name]
        print(f"  {len(pairs) - len(gaps):>2}/{len(pairs):<2} {name}" + (f"  missing: {gaps}" if gaps else ""))
    print(f"Found {total - sum(map(len, missing.values()))} of {total} pairs")
    print("Not covered:")
    for line in NOT_COVERED:
        print(f"  - {line}")


if __name__ == "__main__":
    main()
