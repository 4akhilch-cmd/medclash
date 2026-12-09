"""Curate ~800 real Indian medicine brands from the MIT A-Z Medicines Dataset of India.

Preserves all existing verified brands in `data/curated/brands.csv` & `contains.csv`,
then adds new brands from the MIT dataset whose compositions pass strict automatic
parsing and dose-plausibility checks against our 68 curated ingredients.

Outputs:
- data/raw/indian_medicine_subset.csv (raw extracted rows for auditability)
- data/curated/brands.csv
- data/curated/contains.csv

Deterministic output: sorted cleanly by brand key.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CURATED_DIR = REPO_ROOT / "data" / "curated"
RAW_DIR = REPO_ROOT / "data" / "raw"

DATASET_SOURCE = (
    "https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/indian_medicine_data.csv"
)
PHARMACY_SOURCE = "https://www.1mg.com/"

# Iconic Indian household & demo brands (guaranteed keys + exact verified compositions)
CORE_BRANDS: list[tuple[str, str, str, str, str, list[tuple[str, float]]]] = [
    ("dolo650", "Dolo 650", "Micro Labs Ltd", "Tablet", PHARMACY_SOURCE, [("paracetamol", 650)]),
    ("sinarest", "Sinarest", "Centaur Pharmaceuticals Pvt Ltd", "Tablet", PHARMACY_SOURCE, [("paracetamol", 500), ("chlorpheniramine", 2), ("phenylephrine", 10)]),
    ("crocincoldandflu", "Crocin Cold & Flu", "GSK Consumer Healthcare", "Tablet", PHARMACY_SOURCE, [("paracetamol", 500), ("phenylephrine", 10), ("caffeine", 32)]),
    ("crocinadvance", "Crocin Advance", "GSK Consumer Healthcare", "Tablet", PHARMACY_SOURCE, [("paracetamol", 500)]),
    ("calpol500", "Calpol 500", "Glaxo SmithKline Pharmaceuticals Ltd", "Tablet", PHARMACY_SOURCE, [("paracetamol", 500)]),
    ("calpol650", "Calpol 650", "Glaxo SmithKline Pharmaceuticals Ltd", "Tablet", PHARMACY_SOURCE, [("paracetamol", 650)]),
    ("ecosprin75", "Ecosprin 75", "USV Ltd", "Tablet", PHARMACY_SOURCE, [("aspirin", 75)]),
    ("ecosprin150", "Ecosprin 150", "USV Ltd", "Tablet", PHARMACY_SOURCE, [("aspirin", 150)]),
    ("disprin", "Disprin", "Reckitt Benckiser", "Tablet", PHARMACY_SOURCE, [("aspirin", 325)]),
    ("brufen400", "Brufen 400", "Abbott", "Tablet", PHARMACY_SOURCE, [("ibuprofen", 400)]),
    ("combiflam", "Combiflam", "Sanofi India Ltd", "Tablet", PHARMACY_SOURCE, [("ibuprofen", 400), ("paracetamol", 325)]),
    ("voveran50", "Voveran 50", "Novartis India Ltd", "Tablet", PHARMACY_SOURCE, [("diclofenac", 50)]),
    ("saridon", "Saridon", "Bayer Pharmaceuticals", "Tablet", PHARMACY_SOURCE, [("paracetamol", 250), ("caffeine", 50)]),
    ("atorva10", "Atorva 10", "Zydus Cadila", "Tablet", PHARMACY_SOURCE, [("atorvastatin", 10)]),
    ("atorva20", "Atorva 20", "Zydus Cadila", "Tablet", PHARMACY_SOURCE, [("atorvastatin", 20)]),
    ("rosuvas10", "Rosuvas 10", "Sun Pharmaceutical Industries Ltd", "Tablet", PHARMACY_SOURCE, [("rosuvastatin", 10)]),
    ("telma40", "Telma 40", "Glenmark Pharmaceuticals Ltd", "Tablet", PHARMACY_SOURCE, [("telmisartan", 40)]),
    ("glycomet500", "Glycomet 500", "USV Ltd", "Tablet", PHARMACY_SOURCE, [("metformin", 500)]),
    ("pan40", "Pan 40", "Alkem Laboratories Ltd", "Tablet", PHARMACY_SOURCE, [("pantoprazole", 40)]),
    ("omez20", "Omez 20", "Dr. Reddy's Laboratories Ltd", "Capsule", PHARMACY_SOURCE, [("omeprazole", 20)]),
    ("clopilet75", "Clopilet 75", "Sun Pharmaceutical Industries Ltd", "Tablet", PHARMACY_SOURCE, [("clopidogrel", 75)]),
    ("lasix40", "Lasix 40", "Sanofi India Ltd", "Tablet", PHARMACY_SOURCE, [("furosemide", 40)]),
    ("allegra120", "Allegra 120", "Sanofi India Ltd", "Tablet", PHARMACY_SOURCE, [("fexofenadine", 120)]),
    ("okacet10", "Okacet 10", "Cipla Ltd", "Tablet", PHARMACY_SOURCE, [("cetirizine", 10)]),
    ("azithral500", "Azithral 500", "Alembic Pharmaceuticals Ltd", "Tablet", PHARMACY_SOURCE, [("azithromycin", 500)]),
    ("claribid500", "Claribid 500", "Abbott", "Tablet", PHARMACY_SOURCE, [("clarithromycin", 500)]),
    ("warf5", "Warf 5", "Cipla Ltd", "Tablet", PHARMACY_SOURCE, [("warfarin", 5)]),
    ("stamlo5", "Stamlo 5", "Dr. Reddy's Laboratories Ltd", "Tablet", PHARMACY_SOURCE, [("amlodipine", 5)]),
    ("thyronorm50", "Thyronorm 50", "Abbott", "Tablet", PHARMACY_SOURCE, [("levothyroxine", 0.05)]),
    ("augmentin625", "Augmentin 625 Duo", "Glaxo SmithKline Pharmaceuticals Ltd", "Tablet", PHARMACY_SOURCE, [("amoxycillin", 500), ("clavulanicacid", 125)]),
    ("ciplox500", "Ciplox 500", "Cipla Ltd", "Tablet", PHARMACY_SOURCE, [("ciprofloxacin", 500)]),
    ("zerodolp", "Zerodol-P", "Ipca Laboratories Ltd", "Tablet", PHARMACY_SOURCE, [("aceclofenac", 100), ("paracetamol", 325)]),
    ("pantocid40", "Pantocid 40", "Sun Pharmaceutical Industries Ltd", "Tablet", PHARMACY_SOURCE, [("pantoprazole", 40)]),
    ("fludac20", "Fludac 20", "Cadila Pharmaceuticals Ltd", "Capsule", PHARMACY_SOURCE, [("fluoxetine", 20)]),
    ("forcan150", "Forcan 150", "Cipla Ltd", "Tablet", PHARMACY_SOURCE, [("fluconazole", 150)]),
]

# Synonym mapping from A-Z dataset ingredient names -> curated ingredient_key
SYNONYMS: dict[str, str] = {
    "paracetamol": "paracetamol",
    "acetaminophen": "paracetamol",
    "ibuprofen": "ibuprofen",
    "diclofenac": "diclofenac",
    "diclofenac sodium": "diclofenac",
    "diclofenac potassium": "diclofenac",
    "aceclofenac": "aceclofenac",
    "naproxen": "naproxen",
    "naproxen sodium": "naproxen",
    "mefenamic acid": "mefenamicacid",
    "nimesulide": "nimesulide",
    "etoricoxib": "etoricoxib",
    "aspirin": "aspirin",
    "acetylsalicylic acid": "aspirin",
    "clopidogrel": "clopidogrel",
    "warfarin": "warfarin",
    "apixaban": "apixaban",
    "rivaroxaban": "rivaroxaban",
    "chlorpheniramine maleate": "chlorpheniramine",
    "chlorpheniramine": "chlorpheniramine",
    "phenylephrine": "phenylephrine",
    "cetirizine": "cetirizine",
    "levocetirizine": "levocetirizine",
    "fexofenadine": "fexofenadine",
    "montelukast": "montelukast",
    "caffeine": "caffeine",
    "omeprazole": "omeprazole",
    "pantoprazole": "pantoprazole",
    "rabeprazole": "rabeprazole",
    "esomeprazole": "esomeprazole",
    "famotidine": "famotidine",
    "domperidone": "domperidone",
    "atorvastatin": "atorvastatin",
    "rosuvastatin": "rosuvastatin",
    "simvastatin": "simvastatin",
    "telmisartan": "telmisartan",
    "losartan": "losartan",
    "olmesartan medoxomil": "olmesartan",
    "olmesartan": "olmesartan",
    "ramipril": "ramipril",
    "enalapril": "enalapril",
    "amlodipine": "amlodipine",
    "cilnidipine": "cilnidipine",
    "metoprolol succinate": "metoprolol",
    "metoprolol tartrate": "metoprolol",
    "metoprolol": "metoprolol",
    "atenolol": "atenolol",
    "bisoprolol": "bisoprolol",
    "hydrochlorothiazide": "hydrochlorothiazide",
    "chlorthalidone": "chlorthalidone",
    "furosemide": "furosemide",
    "torasemide": "torasemide",
    "metformin": "metformin",
    "glimepiride": "glimepiride",
    "gliclazide": "gliclazide",
    "sitagliptin": "sitagliptin",
    "vildagliptin": "vildagliptin",
    "teneligliptin": "teneligliptin",
    "dapagliflozin": "dapagliflozin",
    "empagliflozin": "empagliflozin",
    "levothyroxine": "levothyroxine",
    "thyroxine": "levothyroxine",
    "azithromycin": "azithromycin",
    "clarithromycin": "clarithromycin",
    "amoxycillin": "amoxycillin",
    "amoxicillin": "amoxycillin",
    "clavulanic acid": "clavulanicacid",
    "ciprofloxacin": "ciprofloxacin",
    "levofloxacin": "levofloxacin",
    "ofloxacin": "ofloxacin",
    "cefixime": "cefixime",
    "fluconazole": "fluconazole",
    "fluoxetine": "fluoxetine",
    "escitalopram oxalate": "escitalopram",
    "escitalopram": "escitalopram",
    "sertraline": "sertraline",
}

TOP_MANUFACTURERS = (
    "sun pharmaceutical",
    "cipla",
    "dr reddy",
    "dr. reddy",
    "abbott",
    "lupin",
    "zydus",
    "torrent",
    "alkem",
    "glenmark",
    "glaxo smithkline",
    "sanofi",
    "micro labs",
    "usv",
    "mankind",
    "macleods",
    "intas",
    "aristo",
    "cadila",
    "pfizer",
    "novartis",
    "astrazeneca",
    "alembic",
    "ipca",
    "emcure",
    "centaur",
    "hetero",
    "biocon",
    "jb chemicals",
    "wockhardt",
    "franco-indian",
    "frenz",
    "bayer",
    "erisa",
    "eris",
)

COMP_RE = re.compile(r"^\s*([A-Za-z0-9 \-]+?)\s*\(\s*([0-9]+(?:\.[0-9]+)?)\s*(mg|mcg)\s*\)\s*$", re.IGNORECASE)


def normalize_key(name: str) -> str:
    return re.sub(r"\s+", "", name.lower())


def clean_brand_name(raw_name: str) -> tuple[str, str]:
    """Strip trailing 'Tablet'/'Capsule' etc. for cleaner display name and detect form."""
    s = raw_name.strip()
    form = "Tablet"
    if re.search(r"\bCapsule\b", s, re.IGNORECASE):
        form = "Capsule"
    elif re.search(r"\bTablet\b", s, re.IGNORECASE):
        form = "Tablet"
    else:
        return "", ""
    # Strip trailing form words like 'Tablet', 'Tablet SR', 'Tablet ER', 'Capsule PR', 'DT'
    cleaned = re.sub(
        r"\s+(?:Tablet|Capsule)(?:\s+(?:SR|ER|PR|DR|CR|XR|DT|MD|OD|MR|TR|Plus))?$",
        "",
        s,
        flags=re.IGNORECASE,
    ).strip()
    return cleaned, form


def parse_comp(raw: str) -> tuple[str, float] | None:
    if not raw or not raw.strip():
        return None
    m = COMP_RE.match(raw.strip())
    if not m:
        return None
    ing_raw = m.group(1).strip().lower()
    val = float(m.group(2))
    unit = m.group(3).lower()
    if unit == "mcg":
        val = round(val / 1000.0, 4)
    key = SYNONYMS.get(ing_raw)
    if not key:
        return None
    return key, val


def validate_composition(
    comps: list[tuple[str, float]],
    max_daily_by_ing: dict[str, float | None],
) -> tuple[bool, str]:
    """Automatic composition plausibility check for every newly added brand."""
    if not comps:
        return False, "empty_composition"
    seen_ings: set[str] = set()
    for ing_key, mg in comps:
        if ing_key in seen_ings:
            return False, "duplicate_ingredient_in_brand"
        seen_ings.add(ing_key)
        if mg < 0.01 or mg > 2000.0:
            return False, f"dose_out_of_range({ing_key}:{mg}mg)"
        max_daily = max_daily_by_ing.get(ing_key)
        if max_daily is not None and mg > max_daily:
            return False, f"exceeds_max_daily_mg({ing_key}:{mg}>{max_daily})"
    return True, "ok"


def load_existing_curated(
    valid_ingredients: set[str],
) -> tuple[dict[str, dict[str, str]], list[tuple[str, str, float]], dict[str, int]]:
    """Load existing verified curated brands & contains so hand-audited rows are never lost."""
    brands: dict[str, dict[str, str]] = {}
    contains: list[tuple[str, str, float]] = []
    ing_counts: dict[str, int] = defaultdict(int)

    brands_path = CURATED_DIR / "brands.csv"
    contains_path = CURATED_DIR / "contains.csv"
    if brands_path.exists() and contains_path.exists():
        with open(brands_path, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                brands[row["key"]] = dict(row)
        with open(contains_path, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                bkey, ikey, mg = row["brand_key"], row["ingredient_key"], float(row["mg"])
                if bkey in brands and ikey in valid_ingredients:
                    contains.append((bkey, ikey, mg))
                    ing_counts[ikey] += 1
        return brands, contains, ing_counts

    for key, name, mfr, form, src, comps in CORE_BRANDS:
        brands[key] = {
            "key": key,
            "name": name,
            "manufacturer": mfr,
            "form": form,
            "source": src,
        }
        for ing_key, mg in comps:
            assert ing_key in valid_ingredients, f"Unknown ingredient {ing_key}"
            contains.append((key, ing_key, mg))
            ing_counts[ing_key] += 1
    return brands, contains, ing_counts


def main(raw_csv_path: Path, target_total: int = 800, max_per_ing: int = 25) -> dict[str, object]:
    # Load valid curated ingredient keys + max_daily_mg for automatic dose validation
    valid_ingredients: set[str] = set()
    max_daily_by_ing: dict[str, float | None] = {}
    with open(CURATED_DIR / "ingredients.csv", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            valid_ingredients.add(row["key"])
            raw_max = (row.get("max_daily_mg") or "").strip()
            max_daily_by_ing[row["key"]] = float(raw_max) if raw_max else None

    brands, contains, ing_counts = load_existing_curated(valid_ingredients)
    existing_count = len(brands)
    seen_keys = set(brands.keys())

    # Preserve existing raw subset rows if present
    raw_selected_rows: list[dict[str, str]] = []
    subset_path = RAW_DIR / "indian_medicine_subset.csv"
    existing_raw_ids: set[str] = set()
    if subset_path.exists():
        with open(subset_path, encoding="utf-8", errors="replace") as f:
            for row in csv.DictReader(f):
                raw_selected_rows.append(dict(row))
                existing_raw_ids.add((row.get("id") or "").strip())

    # Scan MIT A-Z dataset and validate every candidate composition automatically
    candidates_by_ing: dict[str, list[tuple[int, dict[str, str], str, str, list[tuple[str, float]]]]] = defaultdict(list)
    reject_counts: Counter[str] = Counter()
    reject_samples: dict[str, list[str]] = defaultdict(list)
    total_scanned = 0

    def record_reject(reason: str, sample: str) -> None:
        reject_counts[reason] += 1
        if len(reject_samples[reason]) < 3:
            reject_samples[reason].append(sample)

    with open(raw_csv_path, encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        for row in reader:
            total_scanned += 1
            raw_name = (row.get("name") or "").strip()
            if row.get("Is_discontinued", "").strip().upper() == "TRUE":
                reject_counts["discontinued"] += 1
                continue
            if row.get("type", "").strip().lower() != "allopathy":
                reject_counts["non_allopathy"] += 1
                continue
            name_clean, form = clean_brand_name(raw_name)
            if not name_clean or len(name_clean) > 32 or len(name_clean) < 4:
                reject_counts["unsupported_form_or_length"] += 1
                continue
            if any(ch in name_clean for ch in ("/", "(", ")", "+", ",")):
                reject_counts["noisy_punctuation_in_name"] += 1
                continue
            bkey = normalize_key(name_clean)
            if not bkey or bkey in seen_keys:
                reject_counts["duplicate_or_existing_key"] += 1
                continue

            c1_raw = (row.get("short_composition1") or "").strip()
            c2_raw = (row.get("short_composition2") or "").strip()
            p1 = parse_comp(c1_raw)
            if not p1:
                record_reject("unmapped_or_unparseable_comp1", f"{raw_name} [{c1_raw}]")
                continue
            comps = [p1]
            if c2_raw:
                p2 = parse_comp(c2_raw)
                if not p2:
                    record_reject("unmapped_or_unparseable_comp2", f"{raw_name} [{c1_raw} + {c2_raw}]")
                    continue
                if p2[0] != p1[0]:
                    comps.append(p2)

            ok, reason = validate_composition(comps, max_daily_by_ing)
            if not ok:
                record_reject("dose_sanity_failed", f"{raw_name} ({reason})")
                continue

            mfr = (row.get("manufacturer_name") or "").strip()
            mfr_low = mfr.lower()
            is_top = any(tm in mfr_low for tm in TOP_MANUFACTURERS)
            if not is_top:
                reject_counts["non_top_manufacturer"] += 1
                continue

            candidates_by_ing[p1[0]].append((len(name_clean), row, name_clean, form, comps))

    ing_order = sorted(valid_ingredients)
    for ing in ing_order:
        candidates_by_ing[ing].sort(key=lambda x: (x[0], x[2]))

    added = 0
    while len(brands) < target_total:
        progress = False
        for ing in ing_order:
            if len(brands) >= target_total:
                break
            if ing_counts[ing] >= max_per_ing:
                continue
            cands = candidates_by_ing.get(ing, [])
            while cands:
                _, raw_row, name_clean, form, comps = cands.pop(0)
                bkey = normalize_key(name_clean)
                if bkey in seen_keys:
                    continue
                seen_keys.add(bkey)
                brands[bkey] = {
                    "key": bkey,
                    "name": name_clean,
                    "manufacturer": raw_row["manufacturer_name"].strip(),
                    "form": form,
                    "source": DATASET_SOURCE,
                }
                for ik, mg in comps:
                    contains.append((bkey, ik, mg))
                    ing_counts[ik] += 1
                rid = (raw_row.get("id") or "").strip()
                if rid not in existing_raw_ids:
                    raw_selected_rows.append(raw_row)
                    existing_raw_ids.add(rid)
                added += 1
                progress = True
                break
        if not progress:
            break

    # Write data/raw/indian_medicine_subset.csv
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    if raw_selected_rows:
        fieldnames = list(raw_selected_rows[0].keys())
        with open(subset_path, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=fieldnames)
            w.writeheader()
            w.writerows(raw_selected_rows)

    # Write data/curated/brands.csv (sorted by key)
    with open(CURATED_DIR / "brands.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["key", "name", "manufacturer", "form", "source"])
        w.writeheader()
        for key in sorted(brands.keys()):
            w.writerow(brands[key])

    # Write data/curated/contains.csv (sorted by brand_key, ingredient_key)
    contains_sorted = sorted(set(contains), key=lambda x: (x[0], x[1]))
    with open(CURATED_DIR / "contains.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["brand_key", "ingredient_key", "mg"])
        for bkey, ikey, mg in contains_sorted:
            mg_str = str(int(mg)) if mg == int(mg) else str(mg)
            w.writerow([bkey, ikey, mg_str])

    summary = {
        "total_scanned": total_scanned,
        "preserved_existing": existing_count,
        "added_verified": added,
        "total_brands": len(brands),
        "total_contains": len(contains_sorted),
        "unique_ingredients_covered": len(ing_counts),
        "total_ingredients": len(valid_ingredients),
        "reject_counts": dict(reject_counts),
        "reject_samples": dict(reject_samples),
    }
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Curate verified Indian brands from the MIT A-Z dataset.")
    parser.add_argument(
        "--raw-csv",
        type=Path,
        default=RAW_DIR / "indian_medicine_data.csv",
        help="Path to the full MIT indian_medicine_data.csv file.",
    )
    parser.add_argument("--target", type=int, default=800, help="Target total brand count.")
    parser.add_argument("--max-per-ing", type=int, default=25, help="Max brands per ingredient.")
    args = parser.parse_args()
    main(args.raw_csv, target_total=args.target, max_per_ing=args.max_per_ing)
