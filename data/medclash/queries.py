"""Load and run the 7 shared MedClash Cypher queries against `data/medclash.rl`."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import relate

from .name_match import pick_brand
from .name_normalise import normalise_query
from .safety import build_swap_refusal
from .trigram import normalize_key, trigram_vector

DISCLAIMER = "Information only, not medical advice. Check with your doctor or pharmacist."

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_DB_PATH = REPO_ROOT / "data" / "medclash.rl"
DEFAULT_QUERIES_DIR = REPO_ROOT / "queries"

QUERY_NAMES = (
    "duplicate_ingredient",
    "same_class",
    "enzyme_clash",
    "direct_interaction",
    "safer_swap",
    "find_brand",
    "household_cabinet",
)

FOOD_ALIASES: dict[str, str] = {
    "grapefruit": "grapefruitjuice",
    "grapefruitjuice": "grapefruitjuice",
    "alcohol": "alcohol",
    "stjohnswort": "stjohnswort",
    "stjohn'swort": "stjohnswort",
    "tobacco": "tobaccosmoke",
    "smoking": "tobaccosmoke",
    "tobaccosmoke": "tobaccosmoke",
    "dairy": "dairy",
    "milk": "dairy",
    "curd": "dairy",
    "paneer": "dairy",
    "yogurt": "dairy",
    "leafygreens": "leafygreens",
    "palak": "leafygreens",
    "spinach": "leafygreens",
    "methi": "leafygreens",
    "saag": "leafygreens",
    "caffeine": "caffeine",
    "chai": "caffeine",
    "tea": "caffeine",
    "coffee": "caffeine",
}


def load_query(name: str, queries_dir: Path | None = None) -> str:
    """Read a named `.cypher` file and strip `//` comment lines."""
    qdir = queries_dir or DEFAULT_QUERIES_DIR
    path = qdir / f"{name}.cypher"
    if not path.exists():
        raise FileNotFoundError(f"Query file not found: {path}")
    lines = [
        ln for ln in path.read_text(encoding="utf-8").splitlines()
        if not ln.lstrip().startswith("//")
    ]
    return "\n".join(lines).strip()


def format_path(steps: list[dict[str, Any]] | None) -> str:
    """Render path step dicts into readable Cypher arrow text.

    Example: `Dolo 650 -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest`
    """
    if not steps:
        return ""
    parts: list[str] = []
    for step in steps:
        if "name" in step:
            parts.append(str(step["name"]))
        elif "rel" in step:
            rel = str(step["rel"])
            if step.get("dir") == "in" or rel.endswith("_REV"):
                clean_rel = rel[:-4] if rel.endswith("_REV") else rel
                parts.append(f"<-[{clean_rel}]-")
            else:
                parts.append(f"-[{rel}]->")
    return " ".join(parts)


def compute_clash_key(row: dict[str, Any]) -> str:
    """Compute canonical clash key matching `web/src/db.ts` for parity checks."""
    ctype = str(row.get("clash_type", ""))
    b1k = str(row.get("brand1_key") or normalize_key(str(row.get("brand1", ""))))
    if ctype == "duplicate_ingredient":
        b2k = str(row.get("brand2_key") or normalize_key(str(row.get("brand2", ""))))
        ing = normalize_key(str(row.get("ingredient", "")))
        return f"duplicate_ingredient:{'+'.join(sorted([b1k, b2k]))}:{ing}"
    if ctype == "direct_interaction":
        b2k = str(row.get("brand2_key") or normalize_key(str(row.get("brand2", ""))))
        i1 = normalize_key(str(row.get("ingredient1", "")))
        i2 = normalize_key(str(row.get("ingredient2", "")))
        return f"direct_interaction:{'+'.join(sorted([b1k, b2k]))}:{'+'.join(sorted([i1, i2]))}"
    if ctype == "enzyme_clash":
        enz = normalize_key(str(row.get("enzyme", "")))
        mod_key = str(row.get("modifier_key") or normalize_key(str(row.get("modifier_brand", ""))))
        return f"enzyme_clash:{b1k}:{enz}:{mod_key}"
    if ctype == "same_class":
        b2k = str(row.get("brand2_key") or normalize_key(str(row.get("brand2", ""))))
        dc = normalize_key(str(row.get("drug_class", "")))
        return f"same_class:{'+'.join(sorted([b1k, b2k]))}:{dc}"
    if ctype == "blocked_escape":
        sub = normalize_key(str(row.get("substrate") or row.get("ingredient") or ""))
        return f"blocked_escape:{b1k}:{sub}"
    return f"{ctype}:{b1k}"


class MedClashClient:
    """Runner for MedClash's 7 shared Cypher queries against a `.rl` file."""

    def __init__(
        self,
        db_path: Path | str | None = None,
        queries_dir: Path | str | None = None,
        country: str = "in",
    ) -> None:
        self.country = country.strip().lower()
        if db_path:
            self.db_path = Path(db_path)
        elif self.country == "in":
            self.db_path = DEFAULT_DB_PATH
        else:
            self.db_path = REPO_ROOT / "data" / f"medclash-{self.country}.rl"
        self.queries_dir = Path(queries_dir) if queries_dir else DEFAULT_QUERIES_DIR

    def execute_read_only(
        self, cypher: str, params: dict[str, Any] | None = None
    ) -> list[dict[str, Any]]:
        """Execute a Cypher query only after Relate 1.6.0 `db.classify()` proves it is read-only (`r`)."""
        expected = set(re.findall(r"\$([A-Za-z_][A-Za-z0-9_]*)", cypher))
        bound = {k: v for k, v in (params or {}).items() if k in expected}
        if "person" in expected and "person" not in bound:
            bound["person"] = ""

        db = relate.connect(str(self.db_path), read_only=True)
        try:
            summary = db.classify(cypher, bound)
            if summary.query_type != "r":
                raise PermissionError(
                    f"Read-only safety gate rejected non-read Cypher query (query_type={summary.query_type!r})."
                )
            return [dict(r) for r in db.execute(cypher, bound)]
        finally:
            db.close()

    def run_query(
        self, name: str, params: dict[str, Any] | None = None
    ) -> list[dict[str, Any]]:
        """Execute a named query from `queries/` against the `.rl` file through the read-only safety gate."""
        cypher = load_query(name, self.queries_dir)
        return self.execute_read_only(cypher, params)

    def find_brand(self, query: str, limit: int = 8) -> list[dict[str, Any]]:
        """Hybrid brand search via Relate FULLTEXT (`brand_ft`) + VECTOR (`brand_vec`)."""
        query = normalise_query(query)
        vec = trigram_vector(query)
        clean = query.strip()
        ft_query = re.sub(r"[^A-Za-z0-9\s]+", " ", clean).strip()
        if ft_query and (self.queries_dir / "find_brand_hybrid.cypher").exists():
            rows = self.run_query(
                "find_brand_hybrid", {"query": ft_query, "vec": vec, "limit": limit}
            )
            return rows[:limit]
        rows = self.run_query("find_brand", {"vec": vec, "limit": limit})
        needle = clean.lower()
        needle_key = normalize_key(query)

        def sort_key(r: dict[str, Any]) -> float:
            name_low = str(r.get("name", "")).lower()
            key_low = str(r.get("key", "")).lower()
            boost = (
                0.35
                if (name_low.startswith(needle) or key_low.startswith(needle_key))
                else 0.15
                if needle in name_low
                else 0.0
            )
            return float(r.get("score") or 0.0) + boost

        rows.sort(key=sort_key, reverse=True)
        return rows[:limit]

    def blocked_escape(
        self, brands: list[str], foods: list[str] | None = None
    ) -> list[dict[str, Any]]:
        """Run the 5th clash rule (`blocked_escape.cypher`) checking if all CYP pathways are blocked."""
        unique_brands = list(dict.fromkeys(b for b in brands if b))
        unique_foods = list(
            dict.fromkeys(self.normalize_food_key(f) for f in (foods or []) if f)
        )
        rows = self.run_query(
            "blocked_escape", {"brands": unique_brands, "foods": unique_foods}
        )
        for row in rows:
            row["path_str"] = format_path(row.get("path"))
        return rows

    def resolve_brand_key(self, text: str) -> str | None:
        """Resolve a typed brand name or key to its Brand key; None when unknown or ambiguous."""
        return self.resolve_brand(text)[0]

    def resolve_brand(self, text: str) -> tuple[str | None, list[str]]:
        """Resolve a typed name to `(brand_key, [])`, or `(None, choices)` when no hit is a confident match.

        Spoken numbers, abbreviations and Devanagari/Telugu are normalised first, search ranks
        candidates, then `pick_brand` accepts a typo ("Sinarast") but never a different product or
        strength, and turns a bare family name ("Tylenol") into a list of choices.
        """
        key, _name, choices = self.resolve_brand_named(text)
        return key, choices

    def resolve_brand_named(self, text: str) -> tuple[str | None, str | None, list[str]]:
        """Like `resolve_brand` but also returns the brand name, so callers can say "Did you mean ...?"."""
        text = normalise_query(text)
        key = normalize_key(text)
        hits = self.find_brand(text, limit=15)
        for h in hits:
            if h.get("key") == key:
                return str(h["key"]), str(h.get("name", "")), []
        picked, choices = pick_brand(text, hits)
        names = {str(h.get("key")): str(h.get("name", "")) for h in hits}
        return picked, (names.get(picked) if picked else None), choices

    def did_you_mean(self, typed: str, key: str | None, name: str | None) -> str | None:
        """The brand name to suggest when the resolved brand differs from what was typed, else None."""
        if not key or not name or normalize_key(normalise_query(typed)) == key:
            return None
        return name

    def normalize_food_key(self, text: str) -> str:
        k = normalize_key(text)
        return FOOD_ALIASES.get(k, k)

    def household_cabinet(self, person: str = "") -> list[dict[str, Any]]:
        return self.run_query("household_cabinet", {"person": person})

    def spacing(
        self, brands: list[str], foods: list[str] | None = None
    ) -> list[dict[str, Any]]:
        """Run `queries/spacing.cypher` to find cited dose-spacing rules (`SPACE_APART`)."""
        unique_brands = list(dict.fromkeys(b for b in brands if b))
        unique_foods = list(
            dict.fromkeys(self.normalize_food_key(f) for f in (foods or []) if f)
        )
        rows = self.run_query("spacing", {"brands": unique_brands, "foods": unique_foods})
        for row in rows:
            row["path_str"] = format_path(row.get("path"))
        return rows

    def food_interactions(
        self, brands: list[str], foods: list[str] | None = None
    ) -> list[dict[str, Any]]:
        """Run `queries/food_interaction.cypher` for Indian diet interactions."""
        unique_brands = list(dict.fromkeys(b for b in brands if b))
        unique_foods = list(
            dict.fromkeys(self.normalize_food_key(f) for f in (foods or []) if f)
        )
        rows = self.run_query(
            "food_interaction", {"brands": unique_brands, "foods": unique_foods}
        )
        for row in rows:
            row["path_str"] = format_path(row.get("path"))
        return rows

    def check_cabinet(
        self,
        brands: list[str],
        foods: list[str] | None = None,
        person: str = "",
    ) -> dict[str, Any]:
        """Run all 4 clash queries + safer_swap on a list of brand keys and food keys."""
        unique_brands = list(dict.fromkeys(b for b in brands if b))
        unique_foods = list(
            dict.fromkeys(self.normalize_food_key(f) for f in (foods or []) if f)
        )
        person_clean = (person or "").strip()
        person_param = "" if person_clean.lower() == "custom" else person_clean

        clashes: list[dict[str, Any]] = []
        seen_keys: set[str] = set()

        for qname, params in (
            ("duplicate_ingredient", {"brands": unique_brands, "person": person_param}),
            ("direct_interaction", {"brands": unique_brands}),
            ("enzyme_clash", {"brands": unique_brands, "foods": unique_foods}),
            ("same_class", {"brands": unique_brands}),
            ("blocked_escape", {"brands": unique_brands, "foods": unique_foods}),
        ):
            for row in self.run_query(qname, params):
                ckey = compute_clash_key(row)
                if ckey in seen_keys:
                    continue
                seen_keys.add(ckey)
                row["clash_key"] = ckey
                row["path_str"] = format_path(row.get("path"))
                clashes.append(row)

        # Safer swaps for flagged brands
        flagged: list[str] = []
        for c in clashes:
            for k in ("brand1_key", "brand2_key"):
                v = c.get(k)
                if v and v not in flagged:
                    flagged.append(str(v))

        swaps: dict[str, list[dict[str, Any]]] = {}
        refusal = self.swap_refusal(unique_brands)
        for fkey in [] if refusal else flagged[:4]:
            found = self.run_query(
                "safer_swap",
                {"flagged_brand": fkey, "brands": unique_brands, "foods": unique_foods},
            )
            if found:
                swaps[fkey] = found

        return {
            "brands": unique_brands,
            "foods": unique_foods,
            "clashes": clashes,
            "food_interactions": self.food_interactions(unique_brands, unique_foods),
            "spacing": self.spacing(unique_brands, unique_foods),
            "swaps": swaps,
            "swap_refusal": refusal,
            "disclaimer": DISCLAIMER,
        }

    def swap_refusal(self, brands: list[str]) -> dict[str, Any] | None:
        """Run `queries/high_risk_cabinet.cypher`; a high-risk cabinet gets a refusal instead of swaps."""
        rows = self.run_query("high_risk_cabinet", {"brands": list(dict.fromkeys(b for b in brands if b))})
        return build_swap_refusal(rows[0] if rows else None)

    def likely_ingredient(self, text: str) -> str | None:
        """Name of a known Ingredient contained in an unmatched medicine name (`likely_ingredient.cypher`)."""
        if not text.strip():
            return None
        rows = self.run_query("likely_ingredient", {"text": text})
        return str(rows[0]["ingredient"]) if rows else None
