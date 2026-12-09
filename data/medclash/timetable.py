"""Graph-generated daily pill timetable solver backed by `queries/timetable.cypher`.

Places each medicine into one of five everyday Indian household time slots
(morning empty stomach, breakfast, lunch, evening, bedtime) while satisfying
every `SPACE_APART {hours}` drug-drug and drug-food constraint from Relate.

If no valid assignment satisfies every spacing rule, returns `feasible: False`
with the exact conflicting graph rule(s) instead of guessing.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .queries import DISCLAIMER, MedClashClient

SCHEDULE_DISCLAIMER = (
    "A suggested daily schedule to discuss with your doctor or pharmacist — "
    + DISCLAIMER
)


@dataclass(frozen=True)
class TimeSlot:
    key: str
    label: str
    hour: float
    foods_present: tuple[str, ...]


SLOTS: tuple[TimeSlot, ...] = (
    TimeSlot("empty_stomach", "Morning (empty stomach, 06:30)", 6.5, ()),
    TimeSlot("breakfast", "Breakfast / Chai (08:30)", 8.5, ("dairy", "caffeine")),
    TimeSlot("lunch", "Lunch (13:00)", 13.0, ("dairy",)),
    TimeSlot("evening", "Evening (18:00)", 18.0, ("caffeine",)),
    TimeSlot("bedtime", "Bedtime (22:00)", 22.0, ()),
)

SLOT_BY_KEY: dict[str, TimeSlot] = {s.key: s for s in SLOTS}


def _preferred_slots(row: dict[str, Any]) -> tuple[list[str], str]:
    """Return ordered slot preferences and rationale, honouring TAKES.dose timing hints first."""
    dose_raw = str(row.get("dose") or "").strip()
    dose_low = dose_raw.lower()
    if "empty stomach" in dose_low or "before breakfast" in dose_low:
        return (
            ["empty_stomach", "bedtime", "evening", "lunch", "breakfast"],
            f"Prescribed timing hint ('{dose_raw}') places this dose on an empty stomach (06:30).",
        )
    if "after lunch" in dose_low or "with lunch" in dose_low or "lunch" in dose_low:
        return (
            ["lunch", "evening", "breakfast", "bedtime", "empty_stomach"],
            f"Prescribed timing hint ('{dose_raw}') places this dose at Lunch (13:00).",
        )
    if "bedtime" in dose_low or "night" in dose_low or "after dinner" in dose_low:
        return (
            ["bedtime", "evening", "lunch", "breakfast", "empty_stomach"],
            f"Prescribed timing hint ('{dose_raw}') places this dose at Bedtime (22:00).",
        )
    if "evening" in dose_low:
        return (
            ["evening", "bedtime", "lunch", "breakfast", "empty_stomach"],
            f"Prescribed timing hint ('{dose_raw}') places this dose in the Evening (18:00).",
        )
    if "twice daily" in dose_low or "2x" in dose_low or "bd" in dose_low.split():
        return (
            ["breakfast", "lunch", "evening", "bedtime", "empty_stomach"],
            f"Twice-daily dosing ('{dose_raw}'): first dose at Breakfast (08:30) and second dose at Evening/Dinner (18:00), subject to doctor confirmation.",
        )
    if "morning" in dose_low or "breakfast" in dose_low:
        return (
            ["breakfast", "empty_stomach", "lunch", "evening", "bedtime"],
            f"Prescribed timing hint ('{dose_raw}') places this dose in the morning (Breakfast, 08:30).",
        )

    classes = set(row.get("drug_classes") or [])
    ings = {str(k).lower() for k in (row.get("ingredient_keys") or [])}
    if "levothyroxine" in ings or "Thyroid Hormone" in classes:
        return (
            ["empty_stomach", "bedtime", "evening", "lunch", "breakfast"],
            "Thyroid hormone is best absorbed on an empty stomach (early morning or bedtime away from meals).",
        )
    if "PPI" in classes:
        return (
            ["empty_stomach", "lunch", "evening", "breakfast", "bedtime"],
            "Proton pump inhibitors work best 30–60 min before a meal.",
        )
    if "Loop Diuretic" in classes or "Thiazide Diuretic" in classes:
        return (
            ["breakfast", "lunch", "empty_stomach", "evening", "bedtime"],
            "Diuretics are typically taken earlier in the day to avoid nighttime urination.",
        )
    if "Statin" in classes:
        return (
            ["bedtime", "evening", "lunch", "breakfast", "empty_stomach"],
            "Statins are commonly taken in the evening or at bedtime.",
        )
    return (
        ["breakfast", "lunch", "evening", "bedtime", "empty_stomach"],
        "Standard daily dosing slot with no meal conflict found in our data.",
    )


def _food_distance_ok(slot: TimeSlot, food_key: str, min_hours: float) -> bool:
    """True when `slot` is at least `min_hours` away from every slot containing `food_key`."""
    for other_slot in SLOTS:
        if food_key in other_slot.foods_present:
            if abs(slot.hour - other_slot.hour) < min_hours:
                return False
    return True


def _drug_spacing_path(b1: str, i1: str, i2: str, b2: str) -> str:
    return f"{b1} -[CONTAINS]-> {i1} -[SPACE_APART]-> {i2} <-[CONTAINS]- {b2}"


def _food_spacing_path(b1: str, i1: str, food_name: str) -> str:
    return f"{b1} -[CONTAINS]-> {i1} -[SPACE_APART]-> {food_name}"


def build_timetable(
    client: MedClashClient,
    person: str = "",
    brands: list[str] | None = None,
) -> dict[str, Any]:
    """Compute a graph-grounded daily pill schedule or explain why no valid schedule exists."""
    brand_list = list(dict.fromkeys(b for b in (brands or []) if b))
    rows = client.run_query(
        "timetable",
        {"person": person.strip(), "brands": [] if person.strip() else brand_list},
    )
    if not rows:
        return {
            "person": person.strip() or None,
            "feasible": True,
            "empty": True,
            "slots": {s.key: [] for s in SLOTS},
            "conflicts": [],
            "disclaimer": SCHEDULE_DISCLAIMER,
        }

    # Build per-brand domain of allowed slots after drug-food SPACE_APART rules
    by_key: dict[str, dict[str, Any]] = {str(r["brand_key"]): r for r in rows}
    domains: dict[str, list[str]] = {}
    pref_reasons: dict[str, str] = {}
    impossible_reasons: list[dict[str, Any]] = []

    for r in rows:
        bkey = str(r["brand_key"])
        bname = str(r["brand_name"])
        order, default_reason = _preferred_slots(r)
        pref_reasons[bkey] = default_reason
        food_rules = list(r.get("food_spacing") or [])

        allowed: list[str] = []
        for skey in order:
            slot = SLOT_BY_KEY[skey]
            if all(_food_distance_ok(slot, str(fr["other_key"]), float(fr["hours"])) for fr in food_rules):
                allowed.append(skey)

        if not allowed:
            for fr in food_rules:
                impossible_reasons.append(
                    {
                        "brand": bname,
                        "other": fr["other_name"],
                        "hours": fr["hours"],
                        "reason": fr["reason"],
                        "source": fr["source"],
                        "path": _food_spacing_path(bname, str(fr["ingredient"]), str(fr["other_name"])),
                    }
                )
        domains[bkey] = allowed

    # Pairwise drug-drug SPACE_APART constraints: (b1, b2) -> max required hours + rule metadata
    pair_rules: dict[tuple[str, str], dict[str, Any]] = {}
    for r in rows:
        b1 = str(r["brand_key"])
        for dr in r.get("drug_spacing") or []:
            b2 = str(dr["other_key"])
            if b2 not in by_key:
                continue
            pair = (b1, b2) if b1 < b2 else (b2, b1)
            prev = pair_rules.get(pair)
            if prev is None or float(dr["hours"]) > float(prev["hours"]):
                pair_rules[pair] = {
                    "b1": str(r["brand_name"]),
                    "b2": str(dr["other_name"]),
                    "i1": str(dr["ingredient"]),
                    "i2": str(dr["other_ingredient"]),
                    "hours": float(dr["hours"]),
                    "reason": str(dr["reason"]),
                    "source": str(dr["source"]),
                }

    # Backtracking search (most constrained brands first)
    ordered_keys = sorted(
        by_key.keys(),
        key=lambda k: (len(domains[k]), -len(by_key[k].get("drug_spacing") or []), k),
    )
    assignment: dict[str, str] = {}

    def consistent(bkey: str, skey: str) -> bool:
        slot = SLOT_BY_KEY[skey]
        for other_key, other_skey in assignment.items():
            pair = (bkey, other_key) if bkey < other_key else (other_key, bkey)
            rule = pair_rules.get(pair)
            if rule and abs(slot.hour - SLOT_BY_KEY[other_skey].hour) < float(rule["hours"]):
                return False
        return True

    def solve(idx: int) -> bool:
        if idx == len(ordered_keys):
            return True
        bkey = ordered_keys[idx]
        for skey in domains[bkey]:
            if consistent(bkey, skey):
                assignment[bkey] = skey
                if solve(idx + 1):
                    return True
                del assignment[bkey]
        return False

    feasible = not impossible_reasons and solve(0)

    if not feasible:
        conflicts = list(impossible_reasons)
        for rule in pair_rules.values():
            conflicts.append(
                {
                    "brand": rule["b1"],
                    "other": rule["b2"],
                    "hours": rule["hours"],
                    "reason": rule["reason"],
                    "source": rule["source"],
                    "path": _drug_spacing_path(rule["b1"], rule["i1"], rule["i2"], rule["b2"]),
                }
            )
        return {
            "person": person.strip() or None,
            "feasible": False,
            "empty": False,
            "slots": {s.key: [] for s in SLOTS},
            "conflicts": conflicts,
            "message": (
                "No daily schedule within 06:30–22:00 satisfies every SPACE_APART rule simultaneously. "
                "Review the conflicting spacing rules below with your doctor or pharmacist."
            ),
            "disclaimer": SCHEDULE_DISCLAIMER,
        }

    # Assemble slot schedule with exact graph-rule attribution
    slots_out: dict[str, list[dict[str, Any]]] = {s.key: [] for s in SLOTS}
    for bkey, skey in assignment.items():
        r = by_key[bkey]
        bname = str(r["brand_name"])
        rules_applied: list[dict[str, str]] = []
        for fr in r.get("food_spacing") or []:
            rules_applied.append(
                {
                    "rule": f"Spaced >= {fr['hours']}h from {fr['other_name']}: {fr['reason']}",
                    "path": _food_spacing_path(bname, str(fr["ingredient"]), str(fr["other_name"])),
                    "source": str(fr["source"]),
                }
            )
        for dr in r.get("drug_spacing") or []:
            other_key = str(dr["other_key"])
            if other_key in assignment:
                other_slot_label = SLOT_BY_KEY[assignment[other_key]].label
                rules_applied.append(
                    {
                        "rule": f"Spaced >= {dr['hours']}h from {dr['other_name']} ({other_slot_label}): {dr['reason']}",
                        "path": _drug_spacing_path(
                            bname, str(dr["ingredient"]), str(dr["other_ingredient"]), str(dr["other_name"])
                        ),
                        "source": str(dr["source"]),
                    }
                )
        if not rules_applied:
            ing_list = ", ".join(r.get("ingredients") or [])
            cls_list = ", ".join(r.get("drug_classes") or [])
            path = (
                f"{bname} -[CONTAINS]-> {ing_list} -[IN_CLASS]-> {cls_list}"
                if cls_list
                else f"{bname} -[CONTAINS]-> {ing_list}"
            )
            rules_applied.append({"rule": pref_reasons[bkey], "path": path, "source": ""})

        slots_out[skey].append(
            {
                "brand_key": bkey,
                "brand_name": bname,
                "dose": r.get("dose") or "",
                "ingredients": list(r.get("ingredients") or []),
                "rules": rules_applied,
            }
        )

    return {
        "person": person.strip() or None,
        "feasible": True,
        "empty": False,
        "slot_labels": {s.key: s.label for s in SLOTS},
        "slots": slots_out,
        "conflicts": [],
        "disclaimer": SCHEDULE_DISCLAIMER,
    }
