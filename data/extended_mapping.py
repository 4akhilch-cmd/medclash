"""Ingredient mapping, curated-list loading, strength parsing, and combo ordering.

Exact normalised matching plus explicit alias and trailing-salt tables; never fuzzy.
"""

from __future__ import annotations

import csv
import re
from collections import defaultdict
from pathlib import Path

MINERAL_KEYS = frozenset({"iron", "zinc", "magnesium", "selenium", "copper", "iodine", "boron"})

# Mineral salts whose listed strength is salt weight rather than elemental weight (mg -> null).
MINERAL_SALT_ALIASES: dict[str, str] = {
    "ferrousfumarate": "iron",
    "ferroussulfate": "iron",
    "ferroussulphate": "iron",
    "ferrousgluconate": "iron",
    "ferrousascorbate": "iron",
    "ferrousbisglycinate": "iron",
    "ferrousaspartoglycinate": "iron",
    "ferriccitrate": "iron",
    "ironhydroxidepolymaltose": "iron",
    "magnesiumhydroxide": "magnesium",
    "magnesiumoxide": "magnesium",
    "magnesiumcitrate": "magnesium",
    "magnesiumcarbonate": "magnesium",
    "magnesiumsulfate": "magnesium",
    "magnesiumsulphate": "magnesium",
    "magnesiumsulfateunspecifiedform": "magnesium",
    "magnesiumsulfateheptahydrate": "magnesium",
    "magnesiumglycinate": "magnesium",
    "magnesiumbisglycinate": "magnesium",
    "magnesiumchloride": "magnesium",
    "zincoxide": "zinc",
    "zincsulfate": "zinc",
    "zincsulphate": "zinc",
    "zincsulfatemonohydrate": "zinc",
    "zincsulphatemonohydrate": "zinc",
    "zincgluconate": "zinc",
    "zincacetate": "zinc",
    "zincchloride": "zinc",
    "zinccitrate": "zinc",
    "zincpicolinate": "zinc",
}

# Explicit INN/USAN/salt/vitamin alias table (exact normalised match, never fuzzy).
EXPLICIT_ALIASES: dict[str, str] = {
    "acetaminophen": "paracetamol",
    "paracetamolacetaminophen": "paracetamol",
    "amoxicillin": "amoxycillin",
    "clavulanate": "clavulanicacid",
    "clavulanatepotassium": "clavulanicacid",
    "potassiumclavulanate": "clavulanicacid",
    "salbutamol": "albuterol",
    "cefalexin": "cephalexin",
    "torsemide": "torasemide",
    "rifampin": "rifampicin",
    "frusemide": "furosemide",
    "thyroxine": "levothyroxine",
    "lthyroxine": "levothyroxine",
    "dicycloverine": "dicyclomine",
    "meclozine": "meclizine",
    "valaciclovir": "valacyclovir",
    "glyceryltrinitrate": "nitroglycerin",
    "divalproex": "valproate",
    "divalproexsodium": "valproate",
    "sodiumvalproate": "valproate",
    "valproicacid": "valproate",
    "valproatesodium": "valproate",
    "magnesiumvalproate": "valproate",
    "valproatesemisodium": "valproate",
    "dextroamphetamine": "amphetamine",
    "dextroamphetaminesulfate": "amphetamine",
    "dextroamphetaminesaccharate": "amphetamine",
    "amphetaminesulfate": "amphetamine",
    "amphetamineaspartate": "amphetamine",
    "amphetamineaspartatemonohydrate": "amphetamine",
    "mixedamphetaminesalts": "amphetamine",
    "polyethyleneglycol3350": "polyethyleneglycol",
    "polyethyleneglycol": "polyethyleneglycol",
    "peg3350": "polyethyleneglycol",
    "macrogol": "polyethyleneglycol",
    "macrogol3350": "polyethyleneglycol",
    "coenzymeq10": "coenzymeq10",
    "ubidecarenone": "coenzymeq10",
    "ubiquinone": "coenzymeq10",
    "coq10": "coenzymeq10",
    "fluticasonepropionate": "fluticasone",
    "fluticasonefuroate": "fluticasone",
    "fluticasone": "fluticasone",
    "budesonide": "budesonide",
    "ascorbicacid": "vitaminc",
    "sodiumascorbate": "vitaminc",
    "calciumascorbate": "vitaminc",
    "cholecalciferol": "vitamind3",
    "colecalciferol": "vitamind3",
    "vitamind3cholecalciferol": "vitamind3",
    "cyanocobalamin": "vitaminb12",
    "methylcobalamin": "vitaminb12",
    "mecobalamin": "vitaminb12",
    "hydroxocobalamin": "vitaminb12",
    "pyridoxine": "vitaminb6",
    "vitaminb6pyridoxine": "vitaminb6",
    "thiamine": "vitaminb1",
    "thiamin": "vitaminb1",
    "thiaminevitaminb1": "vitaminb1",
    "thiaminemononitrate": "vitaminb1",
    "thiaminenitrate": "vitaminb1",
    "riboflavin": "vitaminb2",
    "riboflavin5phosphate": "vitaminb2",
    "niacin": "vitaminb3",
    "niacinamide": "vitaminb3",
    "nicotinamide": "vitaminb3",
    "nicotinicacid": "vitaminb3",
    "vitaminb3nicotinicacid": "vitaminb3",
    "alphatocopherol": "vitamine",
    "alphatocopherolacetatedl": "vitamine",
    "alphatocopherolacetate": "vitamine",
    "dlalphatocopherolacetate": "vitamine",
    "dalphatocopherol": "vitamine",
    "tocopherol": "vitamine",
    "tocopherylacetate": "vitamine",
    "vitamineacetate": "vitamine",
    "vitaminaacetate": "vitamina",
    "vitaminapalmitate": "vitamina",
    "retinol": "vitamina",
    "retinylpalmitate": "vitamina",
    "retinylacetate": "vitamina",
    "phytonadione": "vitamink",
    "phytomenadione": "vitamink",
    "menaquinone": "vitamink",
    "vitamink1": "vitamink",
    "vitamink2": "vitamink",
    "omega3acidethylesters": "omega3",
    "omega3fattyacid": "omega3",
    "omega3fattyacids": "omega3",
    "elementaliron": "iron",
    "carbonyliron": "iron",
    "ginkgobiloba": "ginkgo",
    "ginkgobilobaextract": "ginkgo",
    "ginkgobilobaextractegb761": "ginkgo",
    "hypericumperforatum": "stjohnswort",
    "withaniasomnifera": "ashwagandha",
    "atorvastatincalciumpropyleneglycolsolvate": "atorvastatin",
    "dabigatranetexilate": "dabigatran",
    "dabigatranetexilatemesylate": "dabigatran",
    "dapagliflozinpropanediol": "dapagliflozin",
    "dapagliflozinpropanediolmonohydrate": "dapagliflozin",
}

# Trailing salt/hydrate/pharmacopoeia words stripped only from the end of a name.
SALT_SUFFIXES: tuple[str, ...] = (
    "propylene glycol solvate", "unspecified form", "hydrogen sulfate",
    "sodium phosphate", "sodium succinate", "calcium trihydrate",
    "magnesium dihydrate", "magnesium trihydrate",
    "hydrochloride", "dihydrochloride", "hcl", "hydrobromide", "hbr",
    "sulfate", "sulphate", "bisulfate", "bisulphate", "phosphate", "disodium",
    "sodium", "potassium", "calcium", "magnesium", "strontium",
    "maleate", "fumarate", "tartrate", "bitartrate", "succinate",
    "besylate", "besilate", "mesylate", "mesilate", "dimesylate",
    "oxalate", "citrate", "acetate", "propionate", "furoate", "valerate",
    "pamoate", "bromide", "chloride", "nitrate", "carbonate", "bicarbonate",
    "gluconate", "lactate", "malate", "aspartate", "saccharate",
    "hyclate", "axetil", "proxetil", "cilexetil", "medoxomil", "etexilate",
    "xinafoate", "tosylate", "esylate", "tromethamine", "olamine", "meglumine",
    "stearate", "palmitate", "benzoate", "salicylate", "dipotassium",
    "propanediol", "polacrilex", "tannate", "edisylate", "napsylate",
    "estolate", "ethylsuccinate", "lactobionate", "isethionate",
    "anhydrous", "monohydrate", "dihydrate", "trihydrate", "hemihydrate",
    "sesquihydrate", "pentahydrate", "heptahydrate", "hydrate",
    "macrocrystals", "micronized", "ip", "bp", "usp", "nf",
)

# Common FDA generic_name terms per curated key for combo ordering.
EXTRA_GENERIC_TERMS: dict[str, tuple[str, ...]] = {
    "paracetamol": ("acetaminophen", "paracetamol", "apap"),
    "amoxycillin": ("amoxicillin", "amoxycillin"),
    "clavulanicacid": ("clavulanate", "clavulanic acid"),
    "albuterol": ("albuterol", "salbutamol"),
    "hydrochlorothiazide": ("hydrochlorothiazide", "hctz"),
    "valproate": ("divalproex", "valproic acid", "valproate"),
    "amphetamine": ("amphetamine", "dextroamphetamine"),
    "polyethyleneglycol": ("polyethylene glycol", "peg 3350", "peg-3350"),
    "vitaminc": ("ascorbic acid", "vitamin c"),
    "vitamind3": ("cholecalciferol", "vitamin d3"),
    "vitaminb12": ("cyanocobalamin", "methylcobalamin", "vitamin b12"),
    "vitaminb6": ("pyridoxine", "vitamin b6"),
    "vitaminb1": ("thiamine", "thiamin", "vitamin b1"),
    "vitaminb2": ("riboflavin", "vitamin b2"),
    "vitaminb3": ("niacin", "niacinamide", "nicotinamide", "vitamin b3"),
    "vitamine": ("tocopherol", "vitamin e"),
    "vitamina": ("vitamin a", "retinol"),
    "vitamink": ("phytonadione", "vitamin k"),
    "rifampicin": ("rifampin", "rifampicin"),
    "torasemide": ("torsemide", "torasemide"),
    "cephalexin": ("cephalexin", "cefalexin"),
}

IN_NAME_FORM_STRIP = re.compile(
    r"\s+\b(?:Tablet|Tablets|Capsule|Capsules)\b(?=\s+(?:SR|ER|XR|CR|PR|DR|DT|MD|MR|IR|XL|TR)\b|\s*$)",
    re.IGNORECASE,
)
STD_LIQUID_CONC_RE = re.compile(r"^(mg|ug|mcg)/(?:(?:1|2|2\.5|3|5|10|15|20|30)?mL)$")
SOLID_FORMS = frozenset({"tablet", "capsule", "lozenge", "gum", "chewable", "strip"})


def norm_alnum(text: str) -> str:
    """Lower-case text keeping only ASCII a-z and 0-9."""
    return re.sub(r"[^a-z0-9]+", "", text.lower())


def clean_number(val: float) -> int | float:
    """Return int when whole, else float rounded to 6 decimal places."""
    rounded = round(val, 6)
    return int(rounded) if rounded.is_integer() else rounded


def load_curated_ingredients(path: Path) -> tuple[set[str], dict[str, str]]:
    """Load curated ingredient keys and exact normalised name -> key lookup."""
    keys: set[str] = set()
    exact: dict[str, str] = {}
    with open(path, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            key = row["key"].strip()
            keys.add(key)
            exact[key] = key
            exact[norm_alnum(row["name"])] = key
    return keys, exact


def curated_dedup_tokens(name: str) -> set[str]:
    """Generate normalised name tokens for curated-list deduplication."""
    base = norm_alnum(name)
    tokens = {base} if base else set()
    stripped_unit = re.sub(r"(?:mg|mcg|ug|gm|g)$", "", base)
    if stripped_unit:
        tokens.add(stripped_unit)
    stripped_form = norm_alnum(IN_NAME_FORM_STRIP.sub("", name))
    if stripped_form:
        tokens.add(stripped_form)
        tokens.add(re.sub(r"(?:mg|mcg|ug|gm|g)$", "", stripped_form))
    return {t for t in tokens if t}


def load_curated_brands(
    brands_path: Path, contains_path: Path
) -> tuple[set[str], set[tuple[str, frozenset[str]]]]:
    """Load curated brand keys and (normalised_name, ingredient_set) pairs."""
    keys: set[str] = set()
    ing_by_brand: dict[str, set[str]] = defaultdict(set)
    with open(contains_path, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            ing_by_brand[row["brand_key"].strip()].add(row["ingredient_key"].strip())
    sigs: set[tuple[str, frozenset[str]]] = set()
    with open(brands_path, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            bkey = row["key"].strip()
            keys.add(bkey)
            iset = frozenset(ing_by_brand.get(bkey, set()))
            for tok in curated_dedup_tokens(row["name"]):
                sigs.add((tok, iset))
    return keys, sigs


def strip_trailing_salts(raw: str) -> str:
    """Strip known pharmaceutical salt and hydrate suffixes from the end only."""
    cleaned = re.sub(r"[,()]+", " ", raw.lower()).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    changed = True
    while changed:
        changed = False
        for suf in SALT_SUFFIXES:
            if cleaned.endswith(" " + suf):
                cleaned = cleaned[: -(len(suf) + 1)].strip()
                changed = True
                break
    return cleaned


def map_ingredient(raw: str, exact_map: dict[str, str]) -> tuple[str | None, bool]:
    """Map a source ingredient string to (curated_key, is_mineral_salt); never fuzzy."""
    nk = norm_alnum(raw)
    if not nk:
        return None, False
    if nk in exact_map:
        return exact_map[nk], False
    if nk in MINERAL_SALT_ALIASES:
        return MINERAL_SALT_ALIASES[nk], True
    if nk in EXPLICIT_ALIASES:
        return EXPLICIT_ALIASES[nk], False
    nk2 = norm_alnum(strip_trailing_salts(raw))
    if nk2 in exact_map and exact_map[nk2] not in MINERAL_KEYS:
        return exact_map[nk2], False
    if nk2 in EXPLICIT_ALIASES and EXPLICIT_ALIASES[nk2] not in MINERAL_KEYS:
        return EXPLICIT_ALIASES[nk2], False
    return None, False


def parse_us_strength(strength: str, form: str = "") -> tuple[float | int | None, str]:
    """Parse an openFDA strength into (mg_or_null, display_str); drop volume/count artefacts."""
    text = strength.strip()
    m = re.match(r"^([\d.]+)\s*(.*)$", text)
    if not m:
        return None, ""
    val = float(m.group(1))
    unit = m.group(2).strip()
    if unit == "mg/1":
        mg = clean_number(val)
        return mg, f"{mg:g} mg"
    if unit in ("ug/1", "mcg/1"):
        return clean_number(val / 1000.0), f"{clean_number(val):g} mcg"
    if unit == "g/1":
        return clean_number(val * 1000.0), f"{clean_number(val):g} g"
    if form not in SOLID_FORMS and STD_LIQUID_CONC_RE.match(unit):
        clean_unit = unit.replace("ug/", "mcg/")
        return None, f"{clean_number(val):g} {clean_unit}"
    return None, ""


def parse_in_strength(raw_strength: str) -> float | int | None:
    """Parse an India composition strength inside parens; concentrations -> None."""
    text = raw_strength.strip().lower()
    if "/" in text or "%" in text or "iu" in text or text == "na":
        return None
    m = re.match(r"^([\d.]+)\s*(mg|mcg|ug|gm|g)$", text)
    if not m:
        return None
    val = float(m.group(1))
    unit = m.group(2)
    if unit == "mg":
        return clean_number(val)
    if unit in ("mcg", "ug"):
        return clean_number(val / 1000.0)
    return clean_number(val * 1000.0)


def parse_in_composition(text: str) -> tuple[str, float | int | None, str] | None:
    """Parse 'Paracetamol (650mg)' into (ingredient_name, mg_or_null, raw_strength)."""
    stripped = text.strip()
    if not stripped:
        return None
    m = re.match(r"^(.+?)\s*\(([^)]*)\)\s*$", stripped)
    if not m:
        return stripped, None, ""
    raw_name, raw_str = m.group(1).strip(), m.group(2).strip()
    return raw_name, parse_in_strength(raw_str), raw_str


def combine_ingredients(
    items: list[tuple[str, float | int | None]]
) -> list[tuple[str, float | int | None]]:
    """Combine duplicate mapped keys by summing mg; any None yields None."""
    totals: dict[str, float | int | None] = {}
    order: list[str] = []
    for key, mg in items:
        if key not in totals:
            totals[key] = mg
            order.append(key)
        elif totals[key] is None or mg is None:
            totals[key] = None
        else:
            totals[key] = clean_number(float(totals[key]) + float(mg))
    return sorted(((k, totals[k]) for k in order), key=lambda x: x[0])


def _earliest_term_pos(gen_low: str, terms: set[str]) -> int | None:
    """Find the earliest word-bounded occurrence of any term in gen_low."""
    best: int | None = None
    for term in terms:
        if len(term) < 2:
            continue
        m = re.search(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", gen_low)
        if m and (best is None or m.start() < best):
            best = m.start()
    return best


def order_us_combo_ingredients(
    generic_name: str,
    ings: list[tuple[str, float | int | None]],
    raw_by_key: dict[str, list[str]],
) -> tuple[list[tuple[str, float | int | None]], bool]:
    """Order US combo ingredients to match FDA generic_name; return (ordered, order_known)."""
    if len(ings) < 2:
        return ings, True
    gen_low = generic_name.strip().lower()
    if not gen_low:
        return ings, False
    positions: list[tuple[int, tuple[str, float | int | None]]] = []
    for item in ings:
        key = item[0]
        terms = {key, *EXTRA_GENERIC_TERMS.get(key, ())}
        for raw in raw_by_key.get(key, ()):
            terms.add(raw.lower())
            stripped = strip_trailing_salts(raw)
            if stripped:
                terms.add(stripped)
        pos = _earliest_term_pos(gen_low, terms)
        if pos is None:
            return ings, False
        positions.append((pos, item))
    if len({p for p, _ in positions}) != len(ings):
        return ings, False
    positions.sort(key=lambda x: x[0])
    return [item for _, item in positions], True
