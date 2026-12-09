"""Build a small SPEC-compliant fixture Relate database for AG-C development and tests.

Creates `agent/fixture/medclash.rl` using the exact graph schema from `docs/SPEC.md`.
"""

from __future__ import annotations

import hashlib
import math
from pathlib import Path

import relate

DIM = 64


def trigram_vec(text: str, dim: int = DIM) -> list[float]:
    """Compute a 64-dim L2-normalised character-trigram hash vector (SPEC §Graph schema)."""
    cleaned = f" {text.strip().lower()} "
    counts = [0.0] * dim
    if len(cleaned) < 3:
        h = int(hashlib.md5(cleaned.encode("utf-8")).hexdigest(), 16)
        counts[h % dim] += 1.0
    else:
        for i in range(len(cleaned) - 2):
            tri = cleaned[i : i + 3]
            h = int(hashlib.md5(tri.encode("utf-8")).hexdigest(), 16)
            counts[h % dim] += 1.0
    norm = math.sqrt(sum(c * c for c in counts))
    if norm == 0.0:
        return counts
    return [c / norm for c in counts]


def normalize_key(name: str) -> str:
    """Lowercase name without spaces, matching SPEC Brand/Ingredient/Food key."""
    return "".join(name.lower().split())


BRANDS = [
    ("Dolo 650", "Micro Labs", "Tablet", "CDSCO / 1mg public listing"),
    ("Sinarest", "Centaur Pharmaceuticals", "Tablet", "CDSCO / 1mg public listing"),
    ("Pan 40", "Alkem Laboratories", "Tablet", "CDSCO / 1mg public listing"),
    ("Ecosprin 75", "USV", "Tablet", "CDSCO / 1mg public listing"),
    ("Telma 40", "Glenmark", "Tablet", "CDSCO / 1mg public listing"),
    ("Glycomet 500", "USV", "Tablet", "CDSCO / 1mg public listing"),
    ("Atorva 10", "Zydus Cadila", "Tablet", "CDSCO / 1mg public listing"),
    ("Brufen 400", "Abbott", "Tablet", "CDSCO / 1mg public listing"),
    ("Crocin Cold & Flu", "Haleon", "Tablet", "CDSCO / 1mg public listing"),
    ("Crocin Advance", "Haleon", "Tablet", "CDSCO / 1mg public listing"),
    ("Combiflam", "Sanofi", "Tablet", "CDSCO / 1mg public listing"),
    ("Rosuvas 10", "Sun Pharma", "Tablet", "CDSCO / 1mg public listing"),
    ("Clopilet 75", "Sun Pharma", "Tablet", "CDSCO / 1mg public listing"),
    ("Omez 20", "Dr. Reddy's", "Capsule", "CDSCO / 1mg public listing"),
    ("Warf 5", "Cipla", "Tablet", "CDSCO / 1mg public listing"),
    ("Voveran SR 100", "Novartis", "Tablet", "CDSCO / 1mg public listing"),
]

INGREDIENTS = [
    ("Paracetamol", 4000, "FDA OTC Acetaminophen Monograph"),
    ("Chlorpheniramine", 24, "FDA OTC Monograph"),
    ("Phenylephrine", 60, "FDA OTC Monograph"),
    ("Caffeine", 400, "FDA Consumer Update"),
    ("Pantoprazole", 80, "FDA Protonix Label"),
    ("Aspirin", 4000, "FDA OTC Aspirin Label"),
    ("Telmisartan", 80, "FDA Micardis Label"),
    ("Metformin", 2550, "FDA Glucophage Label"),
    ("Atorvastatin", 80, "FDA Lipitor Label"),
    ("Ibuprofen", 3200, "FDA Motrin/Advil Label"),
    ("Rosuvastatin", 40, "FDA Crestor Label"),
    ("Clopidogrel", 75, "FDA Plavix Label"),
    ("Omeprazole", 40, "FDA Prilosec Label"),
    ("Warfarin", None, "FDA Coumadin Label"),
    ("Diclofenac", 150, "FDA Voltaren Label"),
]

CONTAINS = [
    ("Dolo 650", "Paracetamol", 650),
    ("Sinarest", "Paracetamol", 500),
    ("Sinarest", "Chlorpheniramine", 2),
    ("Sinarest", "Phenylephrine", 10),
    ("Pan 40", "Pantoprazole", 40),
    ("Ecosprin 75", "Aspirin", 75),
    ("Telma 40", "Telmisartan", 40),
    ("Glycomet 500", "Metformin", 500),
    ("Atorva 10", "Atorvastatin", 10),
    ("Brufen 400", "Ibuprofen", 400),
    ("Crocin Cold & Flu", "Paracetamol", 500),
    ("Crocin Cold & Flu", "Phenylephrine", 10),
    ("Crocin Cold & Flu", "Caffeine", 32),
    ("Crocin Advance", "Paracetamol", 500),
    ("Combiflam", "Ibuprofen", 400),
    ("Combiflam", "Paracetamol", 325),
    ("Rosuvas 10", "Rosuvastatin", 10),
    ("Clopilet 75", "Clopidogrel", 75),
    ("Omez 20", "Omeprazole", 20),
    ("Warf 5", "Warfarin", 5),
    ("Voveran SR 100", "Diclofenac", 100),
]

ENZYMES = ["CYP3A4", "CYP2D6", "CYP2C9", "CYP2C19", "CYP1A2"]

FOODS = [
    ("Grapefruit juice", "grapefruit"),
    ("Alcohol", "alcohol"),
    ("St John's wort", "stjohnswort"),
]

DRUG_CLASSES = [
    ("Analgesic/Antipyretic", ["fever", "pain"]),
    ("NSAID", ["pain", "fever", "inflammation"]),
    ("Antihistamine", ["cold", "allergy"]),
    ("Decongestant", ["cold"]),
    ("PPI", ["acidity"]),
    ("ARB", ["BP"]),
    ("Biguanide", ["diabetes"]),
    ("Statin", ["cholesterol"]),
    ("Antiplatelet", ["heart"]),
    ("Anticoagulant", ["blood clot"]),
]

IN_CLASS = [
    ("Paracetamol", "Analgesic/Antipyretic"),
    ("Ibuprofen", "NSAID"),
    ("Aspirin", "NSAID"),
    ("Aspirin", "Antiplatelet"),
    ("Diclofenac", "NSAID"),
    ("Chlorpheniramine", "Antihistamine"),
    ("Phenylephrine", "Decongestant"),
    ("Pantoprazole", "PPI"),
    ("Omeprazole", "PPI"),
    ("Telmisartan", "ARB"),
    ("Metformin", "Biguanide"),
    ("Atorvastatin", "Statin"),
    ("Rosuvastatin", "Statin"),
    ("Clopidogrel", "Antiplatelet"),
    ("Warfarin", "Anticoagulant"),
]

METABOLIZED_BY = [
    ("Atorvastatin", "CYP3A4", "major", "FDA Drug Interactions Table (fda.gov)"),
    ("Clopidogrel", "CYP2C19", "major", "FDA Plavix Label / CYP Table (fda.gov)"),
    ("Warfarin", "CYP2C9", "major", "FDA Drug Interactions Table (fda.gov)"),
    ("Omeprazole", "CYP2C19", "major", "FDA Drug Interactions Table (fda.gov)"),
    ("Ibuprofen", "CYP2C9", "minor", "FDA Drug Interactions Table (fda.gov)"),
]

FOOD_INHIBITS = [
    ("grapefruit", "CYP3A4", "strong", "FDA Drug Interactions Table (fda.gov)"),
]

FOOD_INDUCES = [
    ("stjohnswort", "CYP3A4", "strong", "FDA Drug Interactions Table (fda.gov)"),
]

ING_INHIBITS = [
    ("Omeprazole", "CYP2C19", "moderate", "FDA Drug Interactions Table (fda.gov)"),
]

INTERACTS_WITH = [
    (
        "Aspirin",
        "Ibuprofen",
        "major",
        "Ibuprofen can block low-dose aspirin's cardioprotective antiplatelet effect and increases GI bleeding risk.",
        "FDA Information for Healthcare Professionals: Concomitant Use of Ibuprofen and Aspirin (fda.gov)",
    ),
    (
        "Aspirin",
        "Warfarin",
        "major",
        "Additive antiplatelet and anticoagulant effects substantially increase risk of major bleeding.",
        "FDA Coumadin (Warfarin) Label - Drug Interactions (openFDA)",
    ),
    (
        "Ibuprofen",
        "Telmisartan",
        "moderate",
        "NSAIDs may reduce the antihypertensive effect of ARBs and increase risk of renal impairment in older adults.",
        "FDA Micardis (Telmisartan) Label - Drug Interactions (openFDA)",
    ),
    (
        "Diclofenac",
        "Aspirin",
        "major",
        "Combined NSAID therapy increases risk of gastrointestinal ulceration and bleeding.",
        "FDA NSAID Medication Guide (fda.gov)",
    ),
    (
        "Diclofenac",
        "Telmisartan",
        "moderate",
        "NSAIDs may attenuate ARB blood pressure lowering and impair renal function.",
        "FDA Micardis (Telmisartan) Label - Drug Interactions (openFDA)",
    ),
    (
        "Omeprazole",
        "Clopidogrel",
        "major",
        "Omeprazole inhibits CYP2C19 activation of clopidogrel, reducing its antiplatelet efficacy.",
        "FDA Plavix (Clopidogrel) Boxed Warning & Drug Interactions (openFDA)",
    ),
]

PEOPLE = [
    ("Grandpa", 72),
    ("Mom", 64),
    ("Dad", 67),
]

TAKES = [
    ("Grandpa", "Ecosprin 75", "1 tablet daily", "2023-04"),
    ("Grandpa", "Telma 40", "1 tablet morning", "2023-04"),
    ("Grandpa", "Glycomet 500", "1 tablet twice daily", "2022-11"),
    ("Mom", "Dolo 650", "1 tablet as needed", "2026-12"),
    ("Mom", "Sinarest", "1 tablet twice daily", "2026-12"),
    ("Mom", "Pan 40", "1 tablet before breakfast", "2025-01"),
    ("Dad", "Atorva 10", "1 tablet at night", "2024-06"),
]


def build_fixture(db_path: Path) -> Path:
    """Create a fresh fixture .rl file at db_path."""
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()

    db = relate.connect(str(db_path))
    try:
        for name, mfg, form, src in BRANDS:
            vec = trigram_vec(name)
            db.execute(
                "CREATE (:Brand {name: $name, key: $key, manufacturer: $mfg, form: $form, source: $src, "
                "vec: vector($vec, 64, FLOAT32)})",
                {
                    "name": name,
                    "key": normalize_key(name),
                    "mfg": mfg,
                    "form": form,
                    "src": src,
                    "vec": vec,
                },
            )

        for name, max_mg, src in INGREDIENTS:
            db.execute(
                "CREATE (:Ingredient {name: $name, key: $key, max_daily_mg: $max_mg, source: $src})",
                {"name": name, "key": normalize_key(name), "max_mg": max_mg, "src": src},
            )

        for enz in ENZYMES:
            db.execute("CREATE (:Enzyme {name: $name})", {"name": enz})

        for name, key in FOODS:
            db.execute("CREATE (:Food {name: $name, key: $key})", {"name": name, "key": key})

        cond_set: set[str] = set()
        for cls_name, conds in DRUG_CLASSES:
            db.execute("CREATE (:DrugClass {name: $name})", {"name": cls_name})
            for c in conds:
                if c not in cond_set:
                    db.execute("CREATE (:Condition {name: $name})", {"name": c})
                    cond_set.add(c)
                db.execute(
                    "MATCH (dc:DrugClass {name: $dc}), (c:Condition {name: $c}) CREATE (dc)-[:USED_FOR]->(c)",
                    {"dc": cls_name, "c": c},
                )

        for b_name, i_name, mg in CONTAINS:
            db.execute(
                "MATCH (b:Brand {name: $b}), (i:Ingredient {name: $i}) CREATE (b)-[:CONTAINS {mg: $mg}]->(i)",
                {"b": b_name, "i": i_name, "mg": mg},
            )

        for i_name, cls_name in IN_CLASS:
            db.execute(
                "MATCH (i:Ingredient {name: $i}), (dc:DrugClass {name: $dc}) CREATE (i)-[:IN_CLASS]->(dc)",
                {"i": i_name, "dc": cls_name},
            )

        for i_name, enz, role, src in METABOLIZED_BY:
            db.execute(
                "MATCH (i:Ingredient {name: $i}), (e:Enzyme {name: $e}) "
                "CREATE (i)-[:METABOLIZED_BY {role: $role, source: $src}]->(e)",
                {"i": i_name, "e": enz, "role": role, "src": src},
            )

        for f_key, enz, strength, src in FOOD_INHIBITS:
            db.execute(
                "MATCH (f:Food {key: $fk}), (e:Enzyme {name: $e}) "
                "CREATE (f)-[:INHIBITS {strength: $s, source: $src}]->(e)",
                {"fk": f_key, "e": enz, "s": strength, "src": src},
            )

        for f_key, enz, strength, src in FOOD_INDUCES:
            db.execute(
                "MATCH (f:Food {key: $fk}), (e:Enzyme {name: $e}) "
                "CREATE (f)-[:INDUCES {strength: $s, source: $src}]->(e)",
                {"fk": f_key, "e": enz, "s": strength, "src": src},
            )

        for i_name, enz, strength, src in ING_INHIBITS:
            db.execute(
                "MATCH (i:Ingredient {name: $i}), (e:Enzyme {name: $e}) "
                "CREATE (i)-[:INHIBITS {strength: $s, source: $src}]->(e)",
                {"i": i_name, "e": enz, "s": strength, "src": src},
            )

        for i1, i2, sev, eff, src in INTERACTS_WITH:
            db.execute(
                "MATCH (a:Ingredient {name: $a}), (b:Ingredient {name: $b}) "
                "CREATE (a)-[:INTERACTS_WITH {severity: $sev, effect: $eff, source: $src}]->(b)",
                {"a": i1, "b": i2, "sev": sev, "eff": eff, "src": src},
            )

        for p_name, age in PEOPLE:
            db.execute("CREATE (:Person {name: $name, age: $age})", {"name": p_name, "age": age})

        for p_name, b_name, dose, since in TAKES:
            db.execute(
                "MATCH (p:Person {name: $p}), (b:Brand {name: $b}) "
                "CREATE (p)-[:TAKES {dose: $dose, since: $since}]->(b)",
                {"p": p_name, "b": b_name, "dose": dose, "since": since},
            )

        db.execute(
            "CREATE VECTOR INDEX brand_vec IF NOT EXISTS FOR (b:Brand) ON (b.vec) "
            "OPTIONS {indexConfig: {`vector.dimensions`: 64, `vector.similarity_function`: 'cosine'}}"
        )
        db.commit()
    finally:
        db.close()

    return db_path


if __name__ == "__main__":
    out = Path(__file__).resolve().parent / "medclash.rl"
    build_fixture(out)
    print(f"Built fixture Relate DB at {out} ({out.stat().st_size} bytes)")
