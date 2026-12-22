"""Named-query tool layer over a single-file Relate database for MedClash.

Every read operation executes ONLY one of the 7 named `.cypher` queries in `queries/`
(falling back to `agent/fixture/queries/`). Free-form Cypher is never generated.
"""

from __future__ import annotations

import json
import re
import sys
import time
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import relate

DISCLAIMER = "Information only, not medical advice. Check with your doctor or pharmacist."

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
if str(DATA_DIR) not in sys.path:
    sys.path.insert(0, str(DATA_DIR))

from medclash.name_normalise import normalise_query
from medclash.safety import build_swap_refusal
from medclash.trigram import DIM, trigram_vector

DEFAULT_DB_PATH = DATA_DIR / "medclash.rl"
FIXTURE_DB_PATH = Path(__file__).resolve().parent / "fixture" / "medclash.rl"
DEFAULT_QUERIES_DIR = REPO_ROOT / "queries"
FIXTURE_QUERIES_DIR = Path(__file__).resolve().parent / "fixture" / "queries"

REQUIRED_QUERIES = (
    "duplicate_ingredient.cypher",
    "same_class.cypher",
    "enzyme_clash.cypher",
    "direct_interaction.cypher",
    "safer_swap.cypher",
    "find_brand.cypher",
    "household_cabinet.cypher",
)

OPTIONAL_QUERIES = (
    "blocked_escape.cypher",
    "find_brand_hybrid.cypher",
    "high_risk_cabinet.cypher",
)


def trigram_vec(text: str, dim: int = DIM) -> list[float]:
    """Compute the 64-dim L2-normalised character-trigram hash vector via `data/medclash/trigram.py`."""
    return trigram_vector(text, dims=dim)


def format_path(steps: list[dict[str, Any]] | None) -> str:
    """Render a list of `{label, name}` / `{rel}` path steps as readable Cypher arrow text.

    Example:
        Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID <-[IN_CLASS]- Aspirin <-[CONTAINS]- Ecosprin 75
    """
    if not steps:
        return ""
    parts: list[str] = []
    for step in steps:
        if "name" in step:
            parts.append(str(step["name"]))
        elif "rel" in step:
            rel = str(step["rel"])
            direction = step.get("dir", "")
            if rel.endswith("_REV") or direction == "in":
                clean_rel = rel[:-4] if rel.endswith("_REV") else rel
                parts.append(f"<-[{clean_rel}]-")
            else:
                parts.append(f"-[{rel}]->")
    return " ".join(parts)


def resolve_db_path(explicit: str | Path | None = None) -> Path:
    """Resolve the `.rl` database path (explicit > data/medclash.rl > agent/fixture/medclash.rl)."""
    if explicit is not None:
        p = Path(explicit).resolve()
        if not p.exists():
            raise FileNotFoundError(f"Relate database not found: {p}")
        return p
    if DEFAULT_DB_PATH.exists():
        return DEFAULT_DB_PATH
    if FIXTURE_DB_PATH.exists():
        return FIXTURE_DB_PATH
    raise FileNotFoundError(
        "No MedClash .rl database found. Run `python data/build.py` or `python agent/fixture/build_fixture.py`."
    )


def resolve_queries_dir(explicit: str | Path | None = None) -> Path:
    """Resolve the shared Cypher queries directory."""
    if explicit is not None:
        p = Path(explicit).resolve()
        if not p.is_dir():
            raise FileNotFoundError(f"Queries directory not found: {p}")
        return p
    if DEFAULT_QUERIES_DIR.is_dir() and all(
        (DEFAULT_QUERIES_DIR / q).exists() for q in REQUIRED_QUERIES
    ):
        return DEFAULT_QUERIES_DIR
    if FIXTURE_QUERIES_DIR.is_dir():
        return FIXTURE_QUERIES_DIR
    raise FileNotFoundError("No queries/ directory with MedClash .cypher files found.")


def _strip_leading_comments(cypher: str) -> str:
    """Strip `//` comment lines from a .cypher file while preserving the query body."""
    lines = [ln for ln in cypher.splitlines() if not ln.lstrip().startswith("//")]
    return "\n".join(lines).strip()


def _extract_param_names(cypher: str) -> set[str]:
    """Return all `$param` names referenced in a Cypher statement."""
    return set(re.findall(r"\$([A-Za-z_][A-Za-z0-9_]*)", cypher))


class MedClashTools:
    """Deterministic toolset executing ONLY the named MedClash Cypher queries on a `.rl` file."""

    def __init__(
        self,
        db_path: str | Path | None = None,
        queries_dir: str | Path | None = None,
    ) -> None:
        self.db_path = resolve_db_path(db_path)
        self.queries_dir = resolve_queries_dir(queries_dir)
        self._queries: dict[str, str] = {}
        self._db: Any | None = None
        self.tool_trace: list[dict[str, Any]] = []
        for filename in (*REQUIRED_QUERIES, *OPTIONAL_QUERIES):
            qpath = self.queries_dir / filename
            if qpath.exists():
                self._queries[filename[:-7]] = _strip_leading_comments(
                    qpath.read_text(encoding="utf-8")
                )

    def _get_db(self) -> Any:
        """Lazily open and reuse one read-only Relate connection (no writer lease)."""
        if self._db is None:
            self._db = relate.connect(str(self.db_path), read_only=True)
        return self._db

    def close(self) -> None:
        """Close the pooled Relate connection if open."""
        if self._db is not None:
            try:
                self._db.close()
            finally:
                self._db = None

    def __enter__(self) -> MedClashTools:
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()

    def __del__(self) -> None:
        self.close()

    def _run_named_query(self, query_name: str, params: dict[str, Any]) -> list[dict[str, Any]]:
        """Execute one named `.cypher` query against the `.rl` file and log it in `tool_trace`."""
        if query_name not in self._queries:
            raise KeyError(f"Named query '{query_name}.cypher' not found in {self.queries_dir}")
        cypher = self._queries[query_name]
        expected = _extract_param_names(cypher)
        bound = {k: v for k, v in params.items() if k in expected}
        if "person" in expected and "person" not in bound:
            bound["person"] = ""

        t0 = time.perf_counter()
        db = self._get_db()
        rows = [dict(r) for r in db.execute(cypher, bound)]
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        trace_params = {
            k: ("<64-dim vec>" if k in ("vec", "query_vec") else v) for k, v in bound.items()
        }
        self.tool_trace.append(
            {
                "tool": query_name,
                "params": trace_params,
                "row_count": len(rows),
                "elapsed_ms": elapsed_ms,
                "cypher": cypher,
            }
        )
        return rows

    def find_brand(self, query: str, limit: int = 5) -> list[dict[str, Any]]:
        """Fuzzy-search Indian medicine brands using hybrid fulltext+vector or vector search."""
        query = normalise_query(query)
        vec = trigram_vec(query)
        clean_q = re.sub(r"[^A-Za-z0-9 \-]", " ", query).strip()
        if "find_brand_hybrid" in self._queries and clean_q:
            try:
                return self._run_named_query(
                    "find_brand_hybrid",
                    {"query": clean_q, "vec": vec, "query_vec": vec, "limit": limit},
                )
            except Exception:
                pass
        return self._run_named_query(
            "find_brand",
            {"vec": vec, "query_vec": vec, "limit": limit, "query": query},
        )

    def household_cabinet(self, person: str = "") -> list[dict[str, Any]]:
        """Return all medicines taken by `person` (or the entire household if empty)."""
        return self._run_named_query("household_cabinet", {"person": person})

    def duplicate_ingredient(
        self, brands: list[str], person: str = ""
    ) -> list[dict[str, Any]]:
        """Find duplicate active ingredients across cabinet brands."""
        if len(brands) < 2:
            return []
        person_clean = (person or "").strip()
        person_param = "" if person_clean.lower() == "custom" else person_clean
        return self._run_named_query(
            "duplicate_ingredient", {"brands": brands, "person": person_param}
        )

    def same_class(self, brands: list[str]) -> list[dict[str, Any]]:
        """Find two different ingredients belonging to the same DrugClass."""
        if len(brands) < 2:
            return []
        return self._run_named_query("same_class", {"brands": brands})

    def enzyme_clash(self, brands: list[str], foods: list[str] | None = None) -> list[dict[str, Any]]:
        """Find CYP enzyme substrate vs inhibitor/inducer clashes (drug-food and drug-drug)."""
        if not brands:
            return []
        return self._run_named_query(
            "enzyme_clash", {"brands": brands, "foods": foods or []}
        )

    def direct_interaction(self, brands: list[str]) -> list[dict[str, Any]]:
        """Find documented direct drug-drug interactions between cabinet ingredients."""
        if len(brands) < 2:
            return []
        return self._run_named_query("direct_interaction", {"brands": brands})

    def safer_swap(
        self,
        flagged_brand: str,
        other_brands: list[str],
        foods: list[str] | None = None,
    ) -> list[dict[str, Any]]:
        """Find swap brands sharing DrugClass/Condition with zero clash paths (`NOT EXISTS`)."""
        return self._run_named_query(
            "safer_swap",
            {
                "flagged_brand": flagged_brand,
                "brand": flagged_brand,
                "other_brands": other_brands,
                "brands": other_brands,
                "foods": foods or [],
            },
        )

    def remember_medicine(
        self,
        person: str,
        brand_key: str,
        dose: str = "as directed",
        since: str = "2026-12",
    ) -> dict[str, Any]:
        """Persist a `(Person)-[:TAKES]->(Brand)` edge inside a Relate transaction."""
        cypher = (
            "MATCH (b:Brand {key: $brand_key}) "
            "MERGE (p:Person {name: $person}) "
            "MERGE (p)-[t:TAKES]->(b) "
            "SET t.dose = $dose, t.since = $since "
            "RETURN p.name AS person, b.name AS brand, b.key AS brand_key, "
            "t.dose AS dose, t.since AS since"
        )
        t0 = time.perf_counter()
        self.close()
        db = relate.connect(str(self.db_path))
        try:
            rows = [
                dict(r)
                for r in db.execute(
                    cypher,
                    {
                        "person": person,
                        "brand_key": brand_key,
                        "dose": dose,
                        "since": since,
                    },
                )
            ]
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        self.tool_trace.append(
            {
                "tool": "remember_medicine",
                "params": {"person": person, "brand_key": brand_key, "dose": dose, "since": since},
                "row_count": len(rows),
                "elapsed_ms": elapsed_ms,
                "cypher": cypher,
            }
        )
        if not rows:
            raise ValueError(f"Brand key '{brand_key}' not found in database.")
        return rows[0]

    def log_check_run(
        self,
        question: str,
        verdict: str,
        person: str | None = None,
        brand_keys: list[str] | None = None,
        rules_fired: list[str] | None = None,
        paths: list[str] | None = None,
    ) -> dict[str, Any]:
        """Persist an auditable `(:CheckRun)` provenance node + edges in one ACID transaction."""
        run_id = f"chk-{uuid.uuid4().hex[:12]}"
        ts = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
        clean_brands = list(dict.fromkeys(b for b in (brand_keys or []) if b))
        clean_rules = list(dict.fromkeys(r for r in (rules_fired or []) if r))
        clean_paths = [str(p) for p in (paths or []) if p]

        t0 = time.perf_counter()
        self.close()
        db = relate.connect(str(self.db_path))
        db.autocommit = False
        try:
            db.execute(
                "CREATE (r:CheckRun {"
                "  run_id: $run_id, ts: $ts, question: $question, verdict: $verdict, "
                "  rules_fired: $rules_fired, clash_count: $clash_count, paths_json: $paths_json"
                "})",
                {
                    "run_id": run_id,
                    "ts": ts,
                    "question": question,
                    "verdict": verdict,
                    "rules_fired": ",".join(clean_rules),
                    "clash_count": len(clean_paths),
                    "paths_json": json.dumps(clean_paths, ensure_ascii=False),
                },
            )
            if person:
                db.execute(
                    "MATCH (r:CheckRun {run_id: $run_id}), (p:Person {name: $person}) "
                    "MERGE (r)-[:FOR_PERSON]->(p)",
                    {"run_id": run_id, "person": person},
                )
            for bk in clean_brands:
                db.execute(
                    "MATCH (r:CheckRun {run_id: $run_id}), (b:Brand {key: $bk}) "
                    "MERGE (r)-[:CHECKED]->(b)",
                    {"run_id": run_id, "bk": bk},
                )
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        record = {
            "run_id": run_id,
            "ts": ts,
            "question": question,
            "verdict": verdict,
            "person": person,
            "brand_keys": clean_brands,
            "rules_fired": clean_rules,
            "clash_count": len(clean_paths),
            "paths": clean_paths,
        }
        self.tool_trace.append(
            {
                "tool": "log_check_run",
                "params": {"run_id": run_id, "person": person, "brands": clean_brands},
                "row_count": 1,
                "elapsed_ms": elapsed_ms,
                "cypher": "CREATE (r:CheckRun {...}) MERGE (r)-[:FOR_PERSON]->(p) MERGE (r)-[:CHECKED]->(b)",
            }
        )
        return record

    def audit_check_runs(self, limit: int = 20) -> list[dict[str, Any]]:
        """Query persisted `(:CheckRun)` provenance records from the `.rl` store."""
        cypher = (
            "MATCH (r:CheckRun) "
            "OPTIONAL MATCH (r)-[:FOR_PERSON]->(p:Person) "
            "OPTIONAL MATCH (r)-[:CHECKED]->(b:Brand) "
            "WITH r, p, collect(DISTINCT b.name) AS brands "
            "RETURN r.run_id AS run_id, r.ts AS ts, r.question AS question, "
            "r.verdict AS verdict, r.rules_fired AS rules_fired, "
            "r.clash_count AS clash_count, r.paths_json AS paths_json, "
            "p.name AS person, brands "
            "ORDER BY r.ts DESC LIMIT $limit"
        )
        t0 = time.perf_counter()
        db = self._get_db()
        raw_rows = [dict(r) for r in db.execute(cypher, {"limit": limit})]
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        out: list[dict[str, Any]] = []
        for row in raw_rows:
            try:
                paths = json.loads(row.get("paths_json") or "[]")
            except json.JSONDecodeError:
                paths = []
            rules = [x for x in str(row.get("rules_fired") or "").split(",") if x]
            out.append(
                {
                    "run_id": row.get("run_id"),
                    "ts": row.get("ts"),
                    "question": row.get("question"),
                    "verdict": row.get("verdict"),
                    "person": row.get("person"),
                    "brands": [b for b in (row.get("brands") or []) if b],
                    "rules_fired": rules,
                    "clash_count": int(row.get("clash_count") or 0),
                    "paths": paths,
                }
            )
        self.tool_trace.append(
            {
                "tool": "audit_check_runs",
                "params": {"limit": limit},
                "row_count": len(out),
                "elapsed_ms": elapsed_ms,
                "cypher": cypher,
            }
        )
        return out

    def blocked_escape(
        self, brands: list[str], foods: list[str] | None = None
    ) -> list[dict[str, Any]]:
        """Check for medicines whose every CYP clearance enzyme (>=2) is simultaneously inhibited."""
        if "blocked_escape" not in self._queries:
            return []
        return self._run_named_query("blocked_escape", {"brands": brands, "foods": foods or []})

    def swap_refusal(self, brands: list[str]) -> dict[str, Any] | None:
        """High-risk cabinet (anticoagulant, ACEi/ARB + diuretic, lithium, methotrexate, digoxin): refuse swaps."""
        if "high_risk_cabinet" not in self._queries or not brands:
            return None
        rows = self._run_named_query("high_risk_cabinet", {"brands": brands})
        return build_swap_refusal(rows[0] if rows else None)

    def check_cabinet(
        self,
        brands: list[str],
        foods: list[str] | None = None,
        candidate_brand: str | None = None,
        person: str = "",
    ) -> dict[str, Any]:
        """Run all clash queries (4 core + optional blocked_escape) + safer_swap."""
        unique_brands = list(dict.fromkeys(brands))
        unique_foods = list(dict.fromkeys(foods or []))

        duplicates = self.duplicate_ingredient(unique_brands, person=person)
        same_cls = self.same_class(unique_brands)
        enzymes = self.enzyme_clash(unique_brands, unique_foods)
        direct = self.direct_interaction(unique_brands)
        blocked = self.blocked_escape(unique_brands, unique_foods)

        clashes: list[dict[str, Any]] = []
        flagged_keys: list[str] = []

        for row in duplicates:
            row["path_str"] = format_path(row.get("path")) or (
                f"{row['brand1']} -[CONTAINS]-> {row['ingredient']} <-[CONTAINS]- {row['brand2']}"
            )
            clashes.append(row)
            flagged_keys.extend([row.get("brand1_key", ""), row.get("brand2_key", "")])

        for row in same_cls:
            row["path_str"] = format_path(row.get("path")) or (
                f"{row['brand1']} -[CONTAINS]-> {row['ingredient1']} -[IN_CLASS]-> "
                f"{row['drug_class']} <-[IN_CLASS]- {row['ingredient2']} <-[CONTAINS]- {row['brand2']}"
            )
            clashes.append(row)
            flagged_keys.extend([row.get("brand1_key", ""), row.get("brand2_key", "")])

        for row in enzymes:
            row["path_str"] = format_path(row.get("path")) or (
                f"{row['brand1']} -[CONTAINS]-> {row['substrate']} -[METABOLIZED_BY]-> "
                f"{row['enzyme']} <-[{row['action']}]- {row['perpetrator']}"
            )
            clashes.append(row)
            flagged_keys.append(row.get("brand1_key", ""))

        for row in direct:
            row["path_str"] = format_path(row.get("path")) or (
                f"{row['brand1']} -[CONTAINS]-> {row['ingredient1']} -[INTERACTS_WITH]- "
                f"{row['ingredient2']} <-[CONTAINS]- {row['brand2']}"
            )
            clashes.append(row)
            flagged_keys.extend([row.get("brand1_key", ""), row.get("brand2_key", "")])

        for row in blocked:
            row["path_str"] = format_path(row.get("path")) or (
                f"{row['brand1']} -[CONTAINS]-> {row.get('substrate', '')} -[METABOLIZED_BY]-> "
                f"{row.get('enzyme', 'CYP')} (all clearance pathways blocked)"
            )
            clashes.append(row)
            flagged_keys.append(row.get("brand1_key", ""))

        swaps: dict[str, list[dict[str, Any]]] = {}
        refusal = self.swap_refusal(unique_brands)
        if clashes and not refusal:
            swap_targets: list[str] = []
            if candidate_brand and candidate_brand in flagged_keys:
                swap_targets = [candidate_brand]
            else:
                swap_targets = [k for k in dict.fromkeys(flagged_keys) if k][:2]
            for target in swap_targets:
                others = [b for b in unique_brands if b != target]
                found_swaps = self.safer_swap(target, others, unique_foods)
                if found_swaps:
                    swaps[target] = found_swaps

        return {
            "brands": unique_brands,
            "foods": unique_foods,
            "clashes": clashes,
            "swaps": swaps,
            "swap_refusal": refusal,
        }
