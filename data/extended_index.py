"""Build the MedClash wider brand index shards from openFDA NDC and Indian Medicine Dataset.

Outputs (one JSON shard per first letter):
- web/public/brands-ext/<country>/<shard>.json  (country in {us, in}, shard in {0, a..z})
- web/public/brands-ext/meta.json

Standard library only. Deterministic and idempotent.
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import zipfile
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any

try:
    import extended_mapping as em
    import extended_names as en
except ImportError:
    from data import extended_mapping as em
    from data import extended_names as en

DATA_DIR = Path(__file__).resolve().parent
REPO_ROOT = DATA_DIR.parent
CURATED_DIR = DATA_DIR / "curated"
US_PACK_DIR = DATA_DIR / "packs" / "us"
DEFAULT_OUT_DIR = REPO_ROOT / "web" / "public" / "brands-ext"
DEFAULT_US_ZIP = Path("C:/dev/mc-wt/ext/ndc.zip")
DEFAULT_IN_CSV = Path("C:/dev/mc-wt/ext/in.csv")
MAX_SHARD_BYTES = 1_500_000

US_PRODUCT_TYPES = frozenset({"HUMAN PRESCRIPTION DRUG", "HUMAN OTC DRUG"})
US_ALLOWED_ROUTES = frozenset({"ORAL", "RESPIRATORY (INHALATION)", "SUBLINGUAL", "BUCCAL"})

UsGroupItem = tuple[str, str, list[tuple[str, float | int | None]], str, str, bool]


@dataclass
class CandidateRow:
    """Merged candidate product before key assignment and shard trimming."""

    name: str
    form: str
    ingredients: list[tuple[str, float | int | None]]
    source_id: str
    rank: int


@dataclass
class CountryStats:
    """Per-country build counts, drop reasons, shard sizes, and unmapped totals."""

    country: str
    source: str
    date: str
    source_total: int = 0
    kept: int = 0
    dropped: Counter[str] = field(default_factory=Counter)
    unmapped: Counter[str] = field(default_factory=Counter)
    shard_counts: dict[str, int] = field(default_factory=dict)
    shard_bytes: dict[str, int] = field(default_factory=dict)
    shard_trimmed: dict[str, int] = field(default_factory=dict)


def _us_record_drop_reason(record: dict[str, Any], ref_date: str) -> str | None:
    """Return a short drop reason for a US NDC record, or None if eligible."""
    if record.get("finished") is not True:
        return "not_finished"
    if record.get("product_type") not in US_PRODUCT_TYPES:
        return "non_human_or_bulk_or_biologic"
    mcat = (record.get("marketing_category") or "").upper()
    if "HOMEOPATHIC" in mcat or "MEDICAL GAS" in mcat:
        return "homeopathic_or_gas"
    if en.is_us_expired(record, ref_date):
        return "expired"
    routes = record.get("route") or []
    if not routes or not all(rt in US_ALLOWED_ROUTES for rt in routes):
        return "non_oral_or_inhaled_route"
    if en.us_form_from_dosage(record.get("dosage_form") or "") is None:
        return "excluded_dosage_form"
    return None


def _parse_us_actives(
    record: dict[str, Any], form: str, exact_map: dict[str, str], unmapped: Counter[str]
) -> tuple[list[tuple[str, float | int | None]], dict[str, str], bool] | None:
    """Map US active ingredients and order combos per FDA generic_name."""
    ais = record.get("active_ingredients") or []
    if not ais:
        return None
    mapped: list[tuple[str, float | int | None]] = []
    raw_by_key: dict[str, list[str]] = defaultdict(list)
    display_by_key: dict[str, str] = {}
    all_ok = True
    for ai in ais:
        raw_ing = (ai.get("name") or "").strip()
        raw_str = (ai.get("strength") or "").strip()
        if "[hp_" in raw_str:
            return None
        key, is_mineral_salt = em.map_ingredient(raw_ing, exact_map)
        if key is None:
            if raw_ing:
                unmapped[raw_ing] += 1
            all_ok = False
            continue
        mg, disp = em.parse_us_strength(raw_str, form)
        mapped.append((key, None if is_mineral_salt else mg))
        raw_by_key[key].append(raw_ing)
        if disp and key not in display_by_key:
            display_by_key[key] = disp
    if not all_ok:
        return None
    combined = em.combine_ingredients(mapped)
    ordered, order_known = em.order_us_combo_ingredients(
        (record.get("generic_name") or "").strip(), combined, raw_by_key
    )
    return ordered, display_by_key, order_known


def _merge_us_records(
    groups: dict[tuple[str, tuple[tuple[str, float | int | None], ...]], list[UsGroupItem]]
) -> list[CandidateRow]:
    """Merge same name + ingredients + strengths across US labelers."""
    merged: list[CandidateRow] = []
    for items in groups.values():
        best_form = Counter(it[1] for it in items).most_common(1)[0][0]
        labelers = {it[4] for it in items if it[4]}
        best_name = sorted(Counter(it[0] for it in items).items(), key=lambda x: (-x[1], x[0]))[0][0]
        ing_counts = Counter(tuple(it[2]) for it in items)
        best_ings = list(sorted(ing_counts.items(), key=lambda x: (-x[1], str(x[0])))[0][0])
        ndas = sorted(it[3] for it in items if it[5] and it[3])
        source_id = ndas[0] if ndas else sorted(it[3] for it in items if it[3])[0]
        rank = len(labelers) * 10 + (5 if ndas else 0)
        merged.append(CandidateRow(best_name, best_form, best_ings, source_id, rank))
    return merged


def _filter_curated(
    candidates: list[CandidateRow],
    curated_sigs: set[tuple[str, frozenset[str]]],
    stats: CountryStats,
) -> list[CandidateRow]:
    """Drop candidates whose normalised name + ingredient set already exist in curated."""
    kept: list[CandidateRow] = []
    for cand in candidates:
        iset = frozenset(k for k, _ in cand.ingredients)
        if any((tok, iset) in curated_sigs for tok in em.curated_dedup_tokens(cand.name)):
            stats.dropped["already_in_curated"] += 1
            continue
        kept.append(cand)
    return kept


def _us_rec_to_group_entry(
    rec: dict[str, Any], ref_date: str, exact_map: dict[str, str], stats: CountryStats
) -> tuple[tuple[str, tuple[tuple[str, float | int | None], ...]], UsGroupItem] | None:
    """Validate one US record and return (merge_key, group_item) or None."""
    reason = _us_record_drop_reason(rec, ref_date)
    if reason:
        stats.dropped[reason] += 1
        return None
    form = en.us_form_from_dosage(rec.get("dosage_form") or "") or "tablet"
    parsed = _parse_us_actives(rec, form, exact_map, stats.unmapped)
    if parsed is None:
        stats.dropped["unmapped_or_missing_active"] += 1
        return None
    ings, display_by_key, order_known = parsed
    raw_name = (rec.get("brand_name") or "").strip() or (rec.get("generic_name") or "").strip()
    name = en.tidy_us_name(raw_name, ings, display_by_key, order_known)
    if len(re.findall(r"[A-Za-z]", name)) < 2:
        stats.dropped["invalid_name"] += 1
        return None
    is_nda = (rec.get("marketing_category") or "").upper() == "NDA"
    gkey = (name.casefold(), tuple(sorted(ings, key=lambda x: x[0])))
    item: UsGroupItem = (
        name, form, ings, (rec.get("product_ndc") or "").strip(),
        (rec.get("labeler_name") or "").strip(), is_nda,
    )
    return gkey, item


def process_us(
    ndc_zip: Path,
    exact_map: dict[str, str],
    curated_sigs: set[tuple[str, frozenset[str]]],
) -> tuple[list[CandidateRow], CountryStats]:
    """Read openFDA NDC zip, filter, map ingredients, merge labelers, and dedup curated."""
    with zipfile.ZipFile(ndc_zip) as zf:
        with zf.open(zf.namelist()[0]) as fh:
            payload = json.load(fh)
    date_str = str(payload.get("meta", {}).get("last_updated") or "")
    ref_date = date_str.replace("-", "")
    results = payload.get("results", [])
    stats = CountryStats("us", "openFDA NDC directory", date_str, source_total=len(results))
    groups: dict[tuple[str, tuple[tuple[str, float | int | None], ...]], list[UsGroupItem]] = defaultdict(list)
    for rec in results:
        entry = _us_rec_to_group_entry(rec, ref_date, exact_map, stats)
        if entry is not None:
            groups[entry[0]].append(entry[1])
    merged = _merge_us_records(groups)
    stats.dropped["merged_duplicate_labelers"] = sum(len(v) - 1 for v in groups.values())
    return _filter_curated(merged, curated_sigs, stats), stats


def _parse_in_row_actives(
    row: dict[str, str], exact_map: dict[str, str], unmapped: Counter[str]
) -> list[tuple[str, float | int | None]] | None:
    """Parse and map India short_composition1/2; return None if truncated or any unmapped."""
    c1 = row.get("short_composition1") or ""
    c2 = row.get("short_composition2") or ""
    if c2.endswith(" "):
        return None
    parts = [p for p in (c1, c2) if p.strip()]
    if not parts:
        return None
    mapped: list[tuple[str, float | int | None]] = []
    all_ok = True
    for part in parts:
        parsed = em.parse_in_composition(part)
        if parsed is None:
            return None
        raw_ing, mg, raw_str = parsed
        if "%" in raw_str:
            return None
        key, is_mineral_salt = em.map_ingredient(raw_ing, exact_map)
        if key is None:
            unmapped[raw_ing] += 1
            all_ok = False
            continue
        mapped.append((key, None if is_mineral_salt else mg))
    return em.combine_ingredients(mapped) if all_ok else None


def _count_in_manufacturers(in_csv: Path) -> Counter[str]:
    """Count active product rows per Indian manufacturer for popularity ranking."""
    counts: Counter[str] = Counter()
    with open(in_csv, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if (row.get("Is_discontinued") or "").strip().upper() != "TRUE":
                counts[(row.get("manufacturer_name") or "").strip()] += 1
    return counts


def _in_row_to_candidate(
    row: dict[str, str],
    exact_map: dict[str, str],
    mfr_counts: Counter[str],
    stats: CountryStats,
) -> CandidateRow | None:
    """Validate and convert one India CSV row into a CandidateRow, or None if dropped."""
    if (row.get("Is_discontinued") or "").strip().upper() == "TRUE":
        stats.dropped["discontinued"] += 1
        return None
    if (row.get("short_composition2") or "").endswith(" "):
        stats.dropped["truncated_more_than_2_actives"] += 1
        return None
    form = en.in_form_from_row(row.get("name") or "", row.get("pack_size_label") or "")
    if form is None:
        stats.dropped["non_oral_or_inhaled_form"] += 1
        return None
    ings = _parse_in_row_actives(row, exact_map, stats.unmapped)
    if ings is None:
        stats.dropped["unmapped_or_percent_active"] += 1
        return None
    name = en.tidy_in_name(row.get("name") or "")
    if len(re.findall(r"[A-Za-z]", name)) < 2:
        stats.dropped["invalid_name"] += 1
        return None
    rank = mfr_counts[(row.get("manufacturer_name") or "").strip()]
    return CandidateRow(name, form, ings, "", rank)


def process_in(
    in_csv: Path,
    exact_map: dict[str, str],
    curated_sigs: set[tuple[str, frozenset[str]]],
) -> tuple[list[CandidateRow], CountryStats]:
    """Read Indian Medicine Dataset CSV, filter, parse, dedup, and rank by manufacturer."""
    date_str = datetime.fromtimestamp(in_csv.stat().st_mtime).strftime("%Y-%m-%d")
    mfr_counts = _count_in_manufacturers(in_csv)
    stats = CountryStats("in", "Indian-Medicine-Dataset (MIT)", date_str)
    groups: dict[tuple[str, tuple[tuple[str, float | int | None], ...]], CandidateRow] = {}
    with open(in_csv, encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            stats.source_total += 1
            cand = _in_row_to_candidate(row, exact_map, mfr_counts, stats)
            if cand is None:
                continue
            gkey = (cand.name.casefold(), tuple(cand.ingredients))
            prev = groups.get(gkey)
            if prev is None:
                groups[gkey] = cand
            else:
                stats.dropped["merged_duplicate_in_rows"] += 1
                if cand.rank > prev.rank:
                    groups[gkey] = cand
    return _filter_curated(list(groups.values()), curated_sigs, stats), stats


def assign_keys(
    entries: list[CandidateRow], reserved_keys: set[str]
) -> list[tuple[list[Any], int]]:
    """Assign collision-free 'x...' keys sorted deterministically by name."""
    def _sort_key(c: CandidateRow) -> tuple[Any, ...]:
        ings_k = tuple((k, -1.0 if mg is None else float(mg)) for k, mg in c.ingredients)
        return (c.name, c.form, ings_k, c.source_id)

    ordered = sorted(entries, key=_sort_key)
    used = set(reserved_keys)
    result: list[tuple[list[Any], int]] = []
    for cand in ordered:
        base = "x" + em.norm_alnum(cand.name)
        key = base
        suffix = 2
        while key in used:
            key = f"{base}-{suffix}"
            suffix += 1
        used.add(key)
        ing_list = [[k, mg] for k, mg in cand.ingredients]
        result.append(([key, cand.name, cand.form, ing_list, cand.source_id], cand.rank))
    return result


def write_country_shards(
    out_dir: Path,
    country: str,
    entries: list[CandidateRow],
    reserved_keys: set[str],
    stats: CountryStats,
    max_bytes: int = MAX_SHARD_BYTES,
) -> None:
    """Write all 27 shards (0, a..z) for a country and populate shard stats."""
    country_dir = out_dir / country
    country_dir.mkdir(parents=True, exist_ok=True)
    keyed = assign_keys(entries, reserved_keys)
    by_shard: dict[str, list[tuple[list[Any], int]]] = defaultdict(list)
    for row, rank in keyed:
        by_shard[en.shard_char(row[1])].append((row, rank))
    shards = ["0"] + [chr(c) for c in range(ord("a"), ord("z") + 1)]
    total_kept = 0
    for sh in shards:
        rows, trimmed = en.fit_shard_under_limit(by_shard.get(sh, []), max_bytes)
        raw = en.serialize_shard(rows)
        (country_dir / f"{sh}.json").write_bytes(raw)
        stats.shard_counts[sh] = len(rows)
        stats.shard_bytes[sh] = len(raw)
        if trimmed:
            stats.shard_trimmed[sh] = trimmed
            stats.dropped["trimmed_for_shard_size_limit"] += trimmed
        total_kept += len(rows)
    stats.kept = total_kept


def write_meta(out_dir: Path, us_stats: CountryStats, in_stats: CountryStats) -> None:
    """Write web/public/brands-ext/meta.json per FORMAT.md."""
    meta = {
        "v": 1,
        "us": {"count": us_stats.kept, "source": us_stats.source, "date": us_stats.date},
        "in": {"count": in_stats.kept, "source": in_stats.source, "date": in_stats.date},
    }
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")


def print_unmapped_report(country: str, unmapped: Counter[str], limit: int = 60) -> None:
    """Print the top unmapped ingredient names for a country."""
    print(f"\n=== Top {limit} unmapped ingredients ({country.upper()}) ===")
    for rank, (name, count) in enumerate(unmapped.most_common(limit), start=1):
        print(f"{rank:2d}. {count:6d}  {name}")


def build_extended_index(
    us_zip: Path = DEFAULT_US_ZIP,
    in_csv: Path = DEFAULT_IN_CSV,
    out_dir: Path = DEFAULT_OUT_DIR,
    max_bytes: int = MAX_SHARD_BYTES,
) -> tuple[CountryStats, CountryStats]:
    """Build both US and India wider brand index shards and meta.json."""
    _, exact_map = em.load_curated_ingredients(CURATED_DIR / "ingredients.csv")
    in_cur_keys, in_cur_sigs = em.load_curated_brands(CURATED_DIR / "brands.csv", CURATED_DIR / "contains.csv")
    us_cur_keys, us_cur_sigs = em.load_curated_brands(US_PACK_DIR / "brands.csv", US_PACK_DIR / "contains.csv")
    reserved_keys = in_cur_keys | us_cur_keys
    us_entries, us_stats = process_us(us_zip, exact_map, us_cur_sigs)
    in_entries, in_stats = process_in(in_csv, exact_map, in_cur_sigs)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_country_shards(out_dir, "us", us_entries, reserved_keys, us_stats, max_bytes)
    write_country_shards(out_dir, "in", in_entries, reserved_keys, in_stats, max_bytes)
    write_meta(out_dir, us_stats, in_stats)
    return us_stats, in_stats


def main(argv: list[str] | None = None) -> int:
    """CLI entry point to build shards and print summary + top 60 unmapped per country."""
    parser = argparse.ArgumentParser(description="Build MedClash wider brand index shards.")
    parser.add_argument("--us-zip", type=Path, default=DEFAULT_US_ZIP)
    parser.add_argument("--in-csv", type=Path, default=DEFAULT_IN_CSV)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--max-bytes", type=int, default=MAX_SHARD_BYTES)
    args = parser.parse_args(argv)
    us_stats, in_stats = build_extended_index(args.us_zip, args.in_csv, args.out_dir, args.max_bytes)
    for st in (us_stats, in_stats):
        max_sh = max(st.shard_bytes.items(), key=lambda x: x[1])
        print(f"[{st.country.upper()}] source={st.source_total} kept={st.kept} largest={max_sh[0]} ({max_sh[1]:,} B)")
        print(f"  dropped: {dict(st.dropped)}")
        if st.shard_trimmed:
            print(f"  trimmed shards: {st.shard_trimmed}")
        print_unmapped_report(st.country, st.unmapped, 60)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
