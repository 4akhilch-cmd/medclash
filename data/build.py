"""Build data/medclash.rl (single-file Relate DB) + browser export from data/curated/*.csv.

Deterministic and idempotent: running `python data/build.py` twice produces
identical node/relationship counts and identical export artifacts.

Outputs:
- data/medclash.rl
- data/export/medclash.cypher
- data/export/stats.json
- queries/trigram_examples.json
"""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CURATED_DIR = DATA_DIR / "curated"
EXPORT_DIR = DATA_DIR / "export"
QUERIES_DIR = REPO_ROOT / "queries"
DEFAULT_DB_PATH = DATA_DIR / "medclash.rl"

if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from medclash.trigram import DIM, trigram_vector

ENZYMES = ["CYP3A4", "CYP2D6", "CYP2C9", "CYP2C19", "CYP1A2", "CYP2E1"]

# Popularity priority for recognizable Indian household brands (used by safer_swap ordering).
POPULAR_BRAND_RANKS: dict[str, int] = {
    # Tier 10: top single-ingredient household swaps
    "crocinadvance": 10,
    "calpol500": 10,
    "dolo650": 10,
    "rosuvas10": 10,
    "pan40": 10,
    "facid20": 10,
    "allegra120": 10,
    "cetzine": 10,
    "okacet10": 10,
    "clopilet75": 10,
    "amlong": 10,
    "telma40": 10,
    "glycomet500": 10,
    "azithral500": 10,
    "augmentin625": 10,
    "thyronorm50": 10,
    "atorva10": 10,
    "omez20": 10,
    "ecosprin75": 10,
    "brufen400": 10,
    "lasix40": 10,
    # Tier 5: other well-known Indian household/combo brands
    "calpol650": 5,
    "p-250": 5,
    "combiflam": 5,
    "saridon": 5,
    "d-coldtotal": 5,
    "vicksaction500advanced": 5,
    "sinarest": 5,
    "crocincoldandflu": 5,
    "meftal-spas": 5,
    "disprin": 5,
    "ecosprin150": 5,
    "zerodolp": 5,
    "nise": 5,
    "nimulid": 5,
    "chestoncold": 5,
    "pan-d": 5,
    "telma-h": 5,
    "glycomet-gp1": 5,
    "ecosprin-av75": 5,
    "atorva20": 5,
    "voveran50": 5,
}

TRIGRAM_EXAMPLE_NAMES = [
    "Dolo 650",
    "Sinarest",
    "Crocin Cold & Flu",
    "Calpol 500",
    "Ecosprin 75",
    "Brufen 400",
    "Atorva 10",
    "Telma 40",
    "Glycomet 500",
    "Pan 40",
]


def _cypher_str(val: str) -> str:
    """Escape a Python string for single-quoted Cypher literal."""
    escaped = val.replace("\\", "\\\\").replace("'", "\\'")
    return f"'{escaped}'"


def _fmt_vec(vec: list[float]) -> str:
    parts = [f"{v:g}" for v in vec]
    return f"vector([{', '.join(parts)}], {DIM}, FLOAT32)"


def _read_csv(name: str) -> list[dict[str, str]]:
    with open(CURATED_DIR / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


PACKS_DIR = DATA_DIR / "packs"


def _read_pack_csv(country: str, name: str) -> list[dict[str, str]]:
    pack_path = PACKS_DIR / country / name
    if pack_path.exists():
        with open(pack_path, encoding="utf-8") as f:
            return list(csv.DictReader(f))
    return _read_csv(name)


def generate_cypher_statements(country: str = "in") -> list[str]:
    """Generate deterministic Cypher statements to construct the full MedClash graph for a country pack."""
    country = country.strip().lower()
    stmts: list[str] = []

    brands = _read_pack_csv(country, "brands.csv")
    ingredients = _read_csv("ingredients.csv")
    contains = _read_pack_csv(country, "contains.csv")
    enzymes = _read_csv("enzymes.csv")
    foods = _read_csv("foods.csv")
    meals = [m for m in _read_csv("meals.csv") if m["country"] in (country, "both")]
    classes = _read_csv("classes.csv")
    conditions = _read_csv("conditions.csv")
    interactions = _read_csv("interactions.csv")
    food_interactions = (
        _read_csv("food_interactions.csv") if (CURATED_DIR / "food_interactions.csv").exists() else []
    )
    spacing_rows = _read_csv("spacing.csv") if (CURATED_DIR / "spacing.csv").exists() else []
    household = _read_pack_csv(country, "household.csv")
    # Vitamins, minerals and herbs: a shared nutrient is normal, so these never raise a duplicate clash by
    # themselves; queries/nutrient_total.cypher adds them up against the adult upper limit instead.
    supplements = {
        r["key"]: r
        for r in (_read_csv("supplements.csv") if (CURATED_DIR / "supplements.csv").exists() else [])
    }

    # 0a. Declarative Graph Type schema (Relate 1.6.0 ISO GQL)
    # Applied BEFORE UNIQUE constraints because ALTER CURRENT GRAPH TYPE SET resets existing constraints.
    graph_type_body = (
        "{ "
        "(:Brand => {key :: STRING NOT NULL, name :: STRING NOT NULL, country :: STRING NOT NULL}), "
        "(:Ingredient => {key :: STRING NOT NULL, name :: STRING NOT NULL}), "
        "(:Enzyme => {name :: STRING NOT NULL}), "
        "(:Food => {key :: STRING NOT NULL, name :: STRING NOT NULL}), "
        "(:Meal => {key :: STRING NOT NULL, name :: STRING NOT NULL}), "
        "(:DrugClass => {name :: STRING NOT NULL}), "
        "(:Condition => {name :: STRING NOT NULL}), "
        "(:Person => {name :: STRING NOT NULL}), "
        "(:Brand =>)-[:CONTAINS =>]->(:Ingredient =>), "
        "()-[:METABOLIZED_BY => {evidence_level :: STRING NOT NULL, source :: STRING NOT NULL}]->(:Enzyme =>), "
        "()-[:INHIBITS => {strength :: STRING NOT NULL, evidence_level :: STRING NOT NULL, source :: STRING NOT NULL}]->(:Enzyme =>), "
        "()-[:INDUCES => {strength :: STRING NOT NULL, evidence_level :: STRING NOT NULL, source :: STRING NOT NULL}]->(:Enzyme =>), "
        "(:Meal =>)-[:HAS =>]->(:Food =>), "
        "(:Ingredient =>)-[:IN_CLASS =>]->(:DrugClass =>), "
        "(:DrugClass =>)-[:USED_FOR =>]->(:Condition =>), "
        "()-[:INTERACTS_WITH => {severity :: STRING NOT NULL, evidence_level :: STRING NOT NULL, source :: STRING NOT NULL}]->(:Ingredient =>), "
        "(:Ingredient =>)-[:SPACE_APART => {hours :: INTEGER NOT NULL, severity :: STRING NOT NULL, evidence_level :: STRING NOT NULL, source :: STRING NOT NULL}]->(), "
        "(:Person =>)-[:TAKES =>]->(:Brand =>) "
        "}"
    )
    stmts.append(f"CREATE GRAPH TYPE medclash_schema {graph_type_body};")
    stmts.append(f"ALTER CURRENT GRAPH TYPE SET {graph_type_body};")

    # 0b. Uniqueness constraints & range index (enforced at build and runtime, coexisting with Graph Type)
    stmts.append("CREATE CONSTRAINT brand_key_unique IF NOT EXISTS FOR (b:Brand) REQUIRE b.key IS UNIQUE;")
    stmts.append("CREATE CONSTRAINT ingredient_key_unique IF NOT EXISTS FOR (i:Ingredient) REQUIRE i.key IS UNIQUE;")
    stmts.append("CREATE CONSTRAINT enzyme_name_unique IF NOT EXISTS FOR (e:Enzyme) REQUIRE e.name IS UNIQUE;")
    stmts.append("CREATE CONSTRAINT person_name_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.name IS UNIQUE;")
    stmts.append("CREATE INDEX person_name_idx IF NOT EXISTS FOR (p:Person) ON (p.name);")

    # 1. Brands
    for row in sorted(brands, key=lambda r: r["key"]):
        vec = trigram_vector(row["name"])
        pop = POPULAR_BRAND_RANKS.get(row["key"], 0)
        row_country = (row.get("country") or country).strip().lower()
        stmts.append(
            f"CREATE (:Brand {{key: {_cypher_str(row['key'])}, "
            f"name: {_cypher_str(row['name'])}, "
            f"country: {_cypher_str(row_country)}, "
            f"manufacturer: {_cypher_str(row['manufacturer'])}, "
            f"form: {_cypher_str(row['form'])}, "
            f"popular: {pop}, "
            f"source: {_cypher_str(row['source'])}, "
            f"vec: {_fmt_vec(vec)}}});"
        )

    # 2. Ingredients
    for row in sorted(ingredients, key=lambda r: r["key"]):
        max_mg = row.get("max_daily_mg", "").strip()
        mg_part = f"max_daily_mg: {float(max_mg) if '.' in max_mg else int(max_mg)}, " if max_mg else ""
        excluded = (row.get("excluded_from_swaps") or "").strip().lower() == "true"
        reason = (row.get("exclusion_reason") or "").strip()
        excl_part = f"excluded_from_swaps: {'true' if excluded else 'false'}, "
        if reason:
            excl_part += f"exclusion_reason: {_cypher_str(reason)}, "
        supp = supplements.get(row["key"])
        excl_part += f"supplement: {'true' if supp else 'false'}, "
        if supp:
            excl_part += f"display_unit: {_cypher_str(supp['display_unit'].strip())}, "
            note = (supp.get("limit_note") or "").strip()
            if note:
                excl_part += f"limit_note: {_cypher_str(note)}, "
        prodrug = (row.get("prodrug") or "").strip().lower() == "true"
        prodrug_source = (row.get("prodrug_source") or "").strip()
        prodrug_part = f"prodrug: {'true' if prodrug else 'false'}, "
        if prodrug_source:
            prodrug_part += f"prodrug_source: {_cypher_str(prodrug_source)}, "
        stmts.append(
            f"CREATE (:Ingredient {{key: {_cypher_str(row['key'])}, "
            f"name: {_cypher_str(row['name'])}, "
            f"{mg_part}"
            f"{excl_part}"
            f"{prodrug_part}"
            f"source: {_cypher_str(row['source'])}}});"
        )

    # 3. Enzymes
    for enz in ENZYMES:
        stmts.append(f"CREATE (:Enzyme {{name: {_cypher_str(enz)}}});")

    # 4. Foods
    for row in sorted(foods, key=lambda r: r["key"]):
        food_name = (row.get("name_us") if country == "us" else "") or row["name"]
        stmts.append(
            f"CREATE (:Food {{key: {_cypher_str(row['key'])}, name: {_cypher_str(food_name)}}});"
        )

    # 4b. Meals and drinks people name ("palak paneer"), linked to the foods that define them
    for row in sorted(meals, key=lambda r: r["key"]):
        props = ", ".join(
            f"{k}: {_cypher_str(row[k])}" for k in ("key", "name", "name_hi", "name_te", "search_words")
        )
        stmts.append(f"CREATE (:Meal {{{props}}});")
        for food_key in filter(None, row["food_keys"].split(";")):
            stmts.append(
                f"MATCH (m:Meal {{key: {_cypher_str(row['key'])}}}), (f:Food {{key: {_cypher_str(food_key)}}}) "
                "CREATE (m)-[:HAS]->(f);"
            )

    # 5. DrugClasses & Conditions (deduplicated, sorted)
    drug_classes = sorted(
        {r["drug_class"] for r in classes} | {r["drug_class"] for r in conditions}
    )
    for dc in drug_classes:
        stmts.append(f"CREATE (:DrugClass {{name: {_cypher_str(dc)}}});")

    cond_names = sorted({r["condition"] for r in conditions})
    for cond in cond_names:
        stmts.append(f"CREATE (:Condition {{name: {_cypher_str(cond)}}});")

    # 6. Persons (from household.csv)
    people: dict[str, int] = {}
    for row in household:
        people[row["person"]] = int(row["age"])
    for person in sorted(people.keys()):
        stmts.append(
            f"CREATE (:Person {{name: {_cypher_str(person)}, age: {people[person]}}});"
        )

    # 7. CONTAINS relationships
    for row in sorted(contains, key=lambda r: (r["brand_key"], r["ingredient_key"])):
        mg_raw = row["mg"].strip()
        # A supplement strength we could not confirm stays unknown (no mg property), never zero.
        mg_props = ""
        if mg_raw:
            mg_val = float(mg_raw) if "." in mg_raw else int(mg_raw)
            mg_props = f" {{mg: {mg_val}}}"
        stmts.append(
            f"MATCH (b:Brand {{key: {_cypher_str(row['brand_key'])}}}), "
            f"(i:Ingredient {{key: {_cypher_str(row['ingredient_key'])}}}) "
            f"CREATE (b)-[:CONTAINS{mg_props}]->(i);"
        )

    # 8. IN_CLASS relationships
    for row in sorted(classes, key=lambda r: (r["ingredient_key"], r["drug_class"])):
        stmts.append(
            f"MATCH (i:Ingredient {{key: {_cypher_str(row['ingredient_key'])}}}), "
            f"(c:DrugClass {{name: {_cypher_str(row['drug_class'])}}}) "
            f"CREATE (i)-[:IN_CLASS]->(c);"
        )

    # 9. USED_FOR relationships
    for row in sorted(conditions, key=lambda r: (r["drug_class"], r["condition"])):
        stmts.append(
            f"MATCH (c:DrugClass {{name: {_cypher_str(row['drug_class'])}}}), "
            f"(d:Condition {{name: {_cypher_str(row['condition'])}}}) "
            f"CREATE (c)-[:USED_FOR]->(d);"
        )

    # 10. Enzyme relationships (METABOLIZED_BY, INHIBITS, INDUCES)
    for row in sorted(
        enzymes,
        key=lambda r: (r["entity_type"], r["entity_key"], r["rel_type"], r["enzyme"]),
    ):
        etype = row["entity_type"].strip()
        ekey = row["entity_key"].strip()
        rtype = row["rel_type"].strip()
        enz = row["enzyme"].strip()
        src = row["source"].strip()
        ev = (row.get("evidence_level") or "FDA CYP Table (Regulatory)").strip()
        if rtype == "METABOLIZED_BY":
            role = row["role"].strip() or "major"
            props = f"{{role: {_cypher_str(role)}, source: {_cypher_str(src)}, evidence_level: {_cypher_str(ev)}}}"
        else:
            strength = row["strength"].strip() or "moderate"
            props = f"{{strength: {_cypher_str(strength)}, source: {_cypher_str(src)}, evidence_level: {_cypher_str(ev)}}}"
        stmts.append(
            f"MATCH (x:{etype} {{key: {_cypher_str(ekey)}}}), "
            f"(e:Enzyme {{name: {_cypher_str(enz)}}}) "
            f"CREATE (x)-[:{rtype} {props}]->(e);"
        )

    # 11. INTERACTS_WITH relationships (Ingredient <-> Ingredient and Food -> Ingredient)
    for row in sorted(
        interactions, key=lambda r: (r["ingredient1_key"], r["ingredient2_key"])
    ):
        ev = (row.get("evidence_level") or "FDA Drug Label (DailyMed)").strip()
        stmts.append(
            f"MATCH (a:Ingredient {{key: {_cypher_str(row['ingredient1_key'])}}}), "
            f"(b:Ingredient {{key: {_cypher_str(row['ingredient2_key'])}}}) "
            f"CREATE (a)-[:INTERACTS_WITH {{severity: {_cypher_str(row['severity'])}, "
            f"effect: {_cypher_str(row['effect'])}, "
            f"source: {_cypher_str(row['source'])}, "
            f"evidence_level: {_cypher_str(ev)}}}]->(b);"
        )

    for row in sorted(
        food_interactions, key=lambda r: (r["food_key"], r["ingredient_key"])
    ):
        ev = (row.get("evidence_level") or "FDA Drug Label (DailyMed)").strip()
        stmts.append(
            f"MATCH (f:Food {{key: {_cypher_str(row['food_key'])}}}), "
            f"(i:Ingredient {{key: {_cypher_str(row['ingredient_key'])}}}) "
            f"CREATE (f)-[:INTERACTS_WITH {{severity: {_cypher_str(row['severity'])}, "
            f"effect: {_cypher_str(row['effect'])}, "
            f"source: {_cypher_str(row['source'])}, "
            f"evidence_level: {_cypher_str(ev)}}}]->(i);"
        )

    # 11b. SPACE_APART timing relationships (Ingredient -> Ingredient|Food)
    for row in sorted(
        spacing_rows,
        key=lambda r: (r["src_type"], r["src_key"], r["dst_type"], r["dst_key"]),
    ):
        hours = int(row["hours"])
        sev = "major" if hours >= 4 else "moderate"
        ev = (row.get("evidence_level") or "FDA Drug Label (DailyMed)").strip()
        stmts.append(
            f"MATCH (a:{row['src_type']} {{key: {_cypher_str(row['src_key'])}}}), "
            f"(b:{row['dst_type']} {{key: {_cypher_str(row['dst_key'])}}}) "
            f"CREATE (a)-[:SPACE_APART {{hours: {hours}, "
            f"severity: {_cypher_str(sev)}, "
            f"reason: {_cypher_str(row['reason'])}, "
            f"source: {_cypher_str(row['source'])}, "
            f"evidence_level: {_cypher_str(ev)}}}]->(b);"
        )

    # 12. TAKES relationships (household)
    for row in sorted(household, key=lambda r: (r["person"], r["brand_key"])):
        dpd_raw = (row.get("doses_per_day") or "").strip()
        dpd_part = f", doses_per_day: {int(dpd_raw)}" if dpd_raw else ""
        stmts.append(
            f"MATCH (p:Person {{name: {_cypher_str(row['person'])}}}), "
            f"(b:Brand {{key: {_cypher_str(row['brand_key'])}}}) "
            f"CREATE (p)-[:TAKES {{dose: {_cypher_str(row['dose'])}, "
            f"since: {_cypher_str(row['since'])}{dpd_part}}}]->(b);"
        )

    # 13. Fulltext index on Brand(name, manufacturer) for hybrid search
    # (Person.name, Brand.key, Ingredient.key, Enzyme.name are already indexed by their UNIQUE constraints.)
    stmts.append(
        "CREATE FULLTEXT INDEX brand_ft IF NOT EXISTS FOR (b:Brand) ON EACH [b.name, b.manufacturer];"
    )

    # 14. Vector index on Brand.vec
    stmts.append(
        "CREATE VECTOR INDEX brand_vec IF NOT EXISTS FOR (b:Brand) ON (b.vec) "
        "OPTIONS {indexConfig: {`vector.dimensions`: 64, `vector.similarity_function`: 'cosine'}};"
    )

    return stmts


def collect_stats(db: relate.Database) -> dict:
    """Query exact node and relationship counts per label/type from the built DB."""
    labels = ["Brand", "Ingredient", "Enzyme", "Food", "Meal", "DrugClass", "Condition", "Person"]
    rels = [
        "CONTAINS",
        "HAS",
        "METABOLIZED_BY",
        "INHIBITS",
        "INDUCES",
        "IN_CLASS",
        "USED_FOR",
        "INTERACTS_WITH",
        "SPACE_APART",
        "TAKES",
    ]

    node_counts = {}
    for lbl in labels:
        row = next(iter(db.execute(f"MATCH (n:{lbl}) RETURN count(n) AS c")))
        node_counts[lbl] = int(row["c"])

    rel_counts = {}
    for rel in rels:
        row = next(iter(db.execute(f"MATCH ()-[r:{rel}]->() RETURN count(r) AS c")))
        rel_counts[rel] = int(row["c"])

    total_nodes = int(next(iter(db.execute("MATCH (n) RETURN count(n) AS c")))["c"])
    total_rels = int(next(iter(db.execute("MATCH ()-[r]->() RETURN count(r) AS c")))["c"])

    return {
        "nodes": total_nodes,
        "relationships": total_rels,
        "labels": node_counts,
        "relationship_types": rel_counts,
    }


def write_trigram_examples(out_path: Path | None = None) -> list[dict]:
    """Write queries/trigram_examples.json for Python <-> TypeScript parity testing."""
    target = out_path or (QUERIES_DIR / "trigram_examples.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    examples = [
        {"text": name, "name": name, "vec": trigram_vector(name)}
        for name in TRIGRAM_EXAMPLE_NAMES
    ]
    target.write_text(json.dumps(examples, indent=2) + "\n", encoding="utf-8")
    return examples


def build(db_path: Path | None = None, write_exports: bool = True, country: str = "in") -> dict:
    """Rebuild the Relate `.rl` database from curated CSVs + country pack and export browser artifacts."""
    country = country.strip().lower()
    if db_path is not None:
        target_db = Path(db_path)
    elif country == "in":
        target_db = DEFAULT_DB_PATH
    else:
        target_db = DATA_DIR / f"medclash-{country}.rl"
    target_db.parent.mkdir(parents=True, exist_ok=True)

    # Remove existing file(s) so rebuild is strictly idempotent
    for suffix in ("", "-wal", "-shm", ".wal", ".lock"):
        p = Path(str(target_db) + suffix)
        if p.exists():
            p.unlink()

    stmts = generate_cypher_statements(country=country)

    db = relate.connect(str(target_db))
    try:
        for stmt in stmts:
            db.execute(stmt.rstrip(";"))
        db.commit()
        stats = collect_stats(db)
        stats["country"] = country
    finally:
        db.close()

    if write_exports:
        header = (
            f"// MedClash curated knowledge + household graph (country={country}, generated by python data/build.py)\n"
            "// Information only, not medical advice. Check with your doctor or pharmacist.\n\n"
        )
        cypher_text = header + "\n".join(stmts) + "\n"
        stats_text = json.dumps(stats, indent=2) + "\n"

        pack_export_dir = EXPORT_DIR / "packs" / country
        pack_export_dir.mkdir(parents=True, exist_ok=True)
        (pack_export_dir / "medclash.cypher").write_text(cypher_text, encoding="utf-8")
        (pack_export_dir / "stats.json").write_text(stats_text, encoding="utf-8")

        if country == "in":
            EXPORT_DIR.mkdir(parents=True, exist_ok=True)
            (EXPORT_DIR / "medclash.cypher").write_text(cypher_text, encoding="utf-8")
            (EXPORT_DIR / "stats.json").write_text(stats_text, encoding="utf-8")
            write_trigram_examples()

    return stats


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Build MedClash Relate graph for a country pack")
    parser.add_argument(
        "--country",
        choices=["in", "us", "all"],
        default="in",
        help="Country pack to build (default: in)",
    )
    args = parser.parse_args()
    if args.country == "all":
        results = {c: build(country=c) for c in ("in", "us")}
        print(json.dumps(results, indent=2))
    else:
        result = build(country=args.country)
        print(json.dumps(result, indent=2))
