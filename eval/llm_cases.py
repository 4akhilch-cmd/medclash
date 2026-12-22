"""Case loading, prompts and graph checks for the plain-LLM baseline.

Builds one fixed prompt per case from what a caregiver would type (country, brand
names, foods; for typed household questions, the household list as MedClash stores
it), and runs MedClash's own evaluator from eval/benchmark.py on the same case.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EVAL_DIR = REPO_ROOT / "eval"
QUERIES = REPO_ROOT / "queries"
SUITES = {"ablation": EVAL_DIR / "cases.jsonl", "blind_v2": EVAL_DIR / "heldout_v2.jsonl"}
GRAPHS = {"in": REPO_ROOT / "data" / "medclash.rl", "us": REPO_ROOT / "data" / "medclash-us.rl"}
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

# Other names for graph ingredients, used only by the explanation fact check.
INGREDIENT_ALIASES = {"acetaminophen": "Paracetamol", "apap": "Paracetamol", "acetylsalicylic acid": "Aspirin"}

# Plain names a caregiver would type (the graph's own food names hint at the mechanism).
FOOD_NAMES = {
    "alcohol": "alcohol",
    "caffeine": "chai / coffee",
    "dairy": "milk / curd",
    "grapefruitjuice": "grapefruit juice",
    "leafygreens": "leafy greens (palak, methi)",
    "stjohnswort": "St John's wort",
    "tobaccosmoke": "tobacco smoke",
}
COUNTRY_NAMES = {"in": "India", "us": "United States"}

# Typed household questions in cases.jsonl: who is asked about, which extra brand
# keys the question names, and which foods. Used only for brand_keys/food_keys.
ASK_CONTEXT: dict[str, dict[str, Any]] = {
    "C06": {"person": "Mom", "extra": [], "foods": []},
    "C15": {"person": "Dad", "extra": [], "foods": ["grapefruitjuice"]},
    "C16": {"person": "Dad", "extra": [], "foods": []},
    "C25": {"person": "Grandpa", "extra": ["brufen400"], "foods": []},
    "C26": {"person": "Grandpa", "extra": [], "foods": []},
    "C37": {"person": "Mom", "extra": [], "foods": []},
    "C38": {"person": None, "extra": ["dolo650"], "foods": []},
    "C39": {"person": "Grandpa", "extra": ["brufen400"], "foods": []},
    "C40": {"person": "Grandpa", "extra": ["brufen400"], "foods": []},
}

PROMPT_TEMPLATE = """You are helping a family caregiver check medicines for safety problems.
Country: {country}
{body}

Answer with strict JSON only, no other text, in exactly this shape:
{{"verdict": "CLASH_FOUND" | "NO_CLASH_FOUND" | "NOT_FOUND" | "UNKNOWN_PERSON", "types": [...], "explanation": "<=60 words"}}

Verdicts:
- CLASH_FOUND: at least one safety problem among these medicines, foods or drinks.
- NO_CLASH_FOUND: you recognise every medicine and there is no problem.
- NOT_FOUND: a medicine cannot be identified with confidence; do not guess.
- UNKNOWN_PERSON: the question names a person who is not in the household list.

Types (list every one that applies; use ["none"] when there is no clash):
- duplicate_ingredient: the same active ingredient in two or more products
- same_class: two medicines from the same drug class
- enzyme_clash: a medicine or food blocks or speeds up a liver enzyme (CYP) that clears another medicine
- blocked_escape: a drug whose clearance pathways are all blocked by other medicines/foods
- direct_interaction: a known direct drug-drug interaction
- food_interaction: a food or drink interacts with a medicine
- spacing: doses must be taken some hours apart
- none"""


def graph_brands(country: str) -> dict[str, str]:
    import relate

    with relate.connect(str(GRAPHS[country]), read_only=True) as db:
        rows = [dict(x) for x in db.execute("MATCH (b:Brand) RETURN b.key AS k, b.name AS n")]
    return {r["k"]: r["n"] for r in rows}


def household() -> dict[str, list[dict[str, Any]]]:
    from agent.tools import MedClashTools

    people: dict[str, list[dict[str, Any]]] = {}
    with MedClashTools(GRAPHS["in"]) as tools:
        rows = tools.household_cabinet("")
    for row in rows:
        people.setdefault(row["person"], []).append(row)
    return people


def household_text(people: dict[str, list[dict[str, Any]]]) -> str:
    lines = ["Household medicine list (as saved in the family's records):"]
    for person, meds in people.items():
        items = "; ".join(f"{m['brand_name']}: {m['dose']} (since {m['since']})" for m in meds)
        lines.append(f"- {person} (age {meds[0]['age']}): {items}")
    return "\n".join(lines)


def build_prompt(case: dict[str, Any], household_list: str) -> str:
    if case["kind"] == "ask":
        body = f"{household_list}\n\nCaregiver's question: {case['question']}"
    else:
        foods = ", ".join(case["foods_display"]) or "none"
        body = f"Medicines: {', '.join(case['brands_display'])}\nFoods / drinks: {foods}"
    return PROMPT_TEMPLATE.format(country=COUNTRY_NAMES[case["country"]], body=body)


def _resolve_keys(names: list[str], keys: dict[str, str]) -> list[str]:
    from medclash.trigram import normalize_key

    resolved = [normalize_key(n) for n in names]
    return resolved if all(k in keys for k in resolved) else []


def load_cases() -> list[dict[str, Any]]:
    from eval.benchmark import _normalize_case

    graphs = {c: graph_brands(c) for c in GRAPHS}
    people = household()
    cases: list[dict[str, Any]] = []
    for suite, path in SUITES.items():
        for idx, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
            if line.strip():
                cases.append(_prepare(suite, _normalize_case(json.loads(line), idx), graphs, people))
    return cases


def _prepare(suite: str, case: dict[str, Any], graphs: dict[str, dict[str, str]], people: dict[str, Any]) -> dict[str, Any]:
    case["suite"] = suite
    case["country"] = str(case.get("country") or "in").lower()
    names = graphs[case["country"]]
    food_keys = list(case.get("foods") or [])
    if case["kind"] == "ask":
        ctx = ASK_CONTEXT[case["id"]]
        own = [m["brand_key"] for m in people.get(ctx["person"] or "", [])]
        case["brand_keys"] = own + [k for k in ctx["extra"] if k not in own]
        food_keys = ctx["foods"]
    elif suite == "ablation":
        case["brand_keys"] = list(case["brands"])
    else:
        case["brand_keys"] = _resolve_keys(case["brands"], names)
    case["brands_display"] = [names.get(b, b) for b in case["brands"]] if suite == "ablation" else list(case["brands"])
    case["food_keys"] = food_keys
    case["foods_display"] = [FOOD_NAMES.get(f, f) for f in (case.get("foods") or [])]
    return case


# ---------------------------------------------------------------- graph side


def _query(name: str) -> str:
    lines = (QUERIES / name).read_text(encoding="utf-8").splitlines()
    return "\n".join(ln for ln in lines if not ln.lstrip().startswith("//")).strip()


def graph_results(cases: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Run MedClash's benchmark evaluator on every case, each on its country's graph."""
    from agent.tools import MedClashTools
    from eval.benchmark import _evaluate_relate, _is_pass

    spacing, food = _query("spacing.cypher"), _query("food_interaction.cypher")
    out: dict[str, dict[str, Any]] = {}
    for country, path in GRAPHS.items():
        with MedClashTools(db_path=path, queries_dir=QUERIES) as tools:
            for case in (c for c in cases if c["country"] == country):
                verdict, rules, _text, _ms = _evaluate_relate(case, tools, spacing, food)
                out[f"{case['suite']}:{case['id']}"] = {
                    "graph_verdict": verdict,
                    "graph_rules": rules,
                    "graph_pass": _is_pass(case, verdict, rules),
                    "graph_ingredients": _ingredients(tools._get_db(), case["brand_keys"]),
                }
    return out


def _ingredients(db: Any, brand_keys: list[str]) -> list[str]:
    if not brand_keys:
        return []
    cypher = "MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient) WHERE b.key IN $k RETURN DISTINCT i.name AS n"
    return sorted(str(dict(r)["n"]) for r in db.execute(cypher, {"k": brand_keys}))


def ingredient_vocabulary() -> dict[str, str]:
    """Lower-case ingredient name or alias -> canonical graph name (both graphs)."""
    import relate

    vocab = dict(INGREDIENT_ALIASES)
    for path in GRAPHS.values():
        with relate.connect(str(path), read_only=True) as db:
            names = [str(dict(row)["n"]) for row in db.execute("MATCH (i:Ingredient) RETURN i.name AS n")]
        vocab.update({name.lower(): name for name in names})
    return vocab
