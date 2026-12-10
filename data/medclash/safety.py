"""Clinical safety rules shared by the MedClash CLI and the caregiver agent.

Two rules live here so every surface (CLI, agent, web mirror in `web/src/clinicalSafety.ts`)
says exactly the same thing:

* Swap refusal: when `queries/high_risk_cabinet.cypher` flags a cabinet (anticoagulant,
  ACE inhibitor/ARB plus a diuretic, lithium, or methotrexate), the swap list is replaced by
  `SWAP_REFUSAL_MESSAGE`. MedClash never suggests changing medicines in such a cabinet.
* Unknown medicine: a typed or scanned name that resolves to no Brand is reported as
  "not checked", never as "no clash found".
"""

from __future__ import annotations

from typing import Any

SWAP_REFUSAL_MESSAGE = "Ask a pharmacist before changing anything in this cabinet"

UNKNOWN_MEDICINE_MESSAGE = "This medicine is not in MedClash's data yet, so it was not checked"

AMBIGUOUS_MEDICINE_MESSAGE = "This name matches more than one product, so it was not checked"

# Rule flags returned by `queries/high_risk_cabinet.cypher`, in display order.
HIGH_RISK_RULES: dict[str, str] = {
    "anticoagulant": "an anticoagulant (blood thinner)",
    "raas_diuretic": "an ACE inhibitor or ARB together with a diuretic",
    "lithium": "lithium",
    "methotrexate": "methotrexate",
}


def build_swap_refusal(row: dict[str, Any] | None) -> dict[str, Any] | None:
    """Turn the single `high_risk_cabinet` row into a swap-refusal record (None when not high risk)."""
    if not row or not row.get("high_risk"):
        return None
    reasons = [label for flag, label in HIGH_RISK_RULES.items() if row.get(flag)]
    triggers = sorted(str(t) for t in (row.get("triggers") or []) if t)
    return {
        "message": SWAP_REFUSAL_MESSAGE,
        "reasons": reasons,
        "triggers": triggers,
    }


def swap_refusal_text(refusal: dict[str, Any]) -> str:
    """One-line refusal shown in place of the swap list, e.g. `Ask a pharmacist ... (contains Warfarin).`"""
    triggers = refusal.get("triggers") or []
    reasons = refusal.get("reasons") or []
    if not reasons:
        return f"{SWAP_REFUSAL_MESSAGE}."
    found = f"{', '.join(triggers)}: " if triggers else ""
    return f"{SWAP_REFUSAL_MESSAGE} (this cabinet contains {found}{'; '.join(reasons)})."


def unknown_medicine_text(name: str, likely_ingredient: str | None = None, choices: list[str] | None = None) -> str:
    """Message for a medicine name that matched no single Brand: likely ingredient and choices when known."""
    if choices:
        return f"'{name.strip()}': {AMBIGUOUS_MEDICINE_MESSAGE}. Did you mean: {', '.join(choices)}?"
    text = f"'{name.strip()}': {UNKNOWN_MEDICINE_MESSAGE}."
    if likely_ingredient:
        text += f" It may contain {likely_ingredient} (the name includes that ingredient)."
    return text
