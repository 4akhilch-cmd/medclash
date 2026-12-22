"""MedClash Caregiver Assistant: answers household medicine questions by quoting Relate paths.

Runs offline by default (zero API keys, zero network calls). Optional `--gemini` mode uses
`GEMINI_API_KEY` (free tier) with function calling restricted strictly to the named query tools.

Examples:
    python agent/ask.py "Can Grandpa take Brufen for knee pain?"
    python agent/ask.py "Can Dad have grapefruit juice with Atorva 10?"
    python agent/ask.py "Mom started Crocin Cold & Flu"
    python agent/ask.py --gemini "Can Grandpa take Brufen for knee pain?"
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

# Allow running both as `python agent/ask.py` and `python -m agent.ask`; data/ holds the medclash package.
_REPO_ROOT = Path(__file__).resolve().parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))
if str(_REPO_ROOT / "data") not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT / "data"))

from medclash.name_match import is_confident_match
from medclash.name_normalise import normalise_query
from medclash.safety import country_from_db_path, localise_result, swap_refusal_text, unknown_medicine_text
from medclash.trigram import normalize_key

from agent.tools import DISCLAIMER, MedClashTools
from agent.toon import compare_json_vs_toon, format_evidence_toon
from agent.wording import neutralize_safety_claims

FOOD_ALIASES: dict[str, str] = {
    "grapefruit": "grapefruit",
    "grapefruit juice": "grapefruit",
    "alcohol": "alcohol",
    "wine": "alcohol",
    "beer": "alcohol",
    "whisky": "alcohol",
    "whiskey": "alcohol",
    "st john's wort": "stjohnswort",
    "st johns wort": "stjohnswort",
}

REMEMBER_RE = re.compile(
    r"^(?:remember\s*[:\-]?\s*)?(?P<person>[A-Za-z]+)\s+"
    r"(?:started|began|is\s+now\s+taking|now\s+takes|added|takes)\s+"
    r"(?P<brand>.+?)(?:\s+(?:for|since|daily|twice|once)\b.*)?[\.\!\?]?$",
    re.IGNORECASE,
)

STOP_WORDS = {
    "can",
    "could",
    "should",
    "may",
    "is",
    "it",
    "ok",
    "okay",
    "safe",
    "to",
    "take",
    "have",
    "drink",
    "eat",
    "give",
    "for",
    "with",
    "and",
    "or",
    "a",
    "an",
    "the",
    "of",
    "in",
    "on",
    "my",
    "what",
    "check",
    "medicines",
    "medicine",
    "cabinet",
    "pills",
    "tablets",
    "together",
    "clash",
    "clashes",
    "interaction",
    "interactions",
    "pain",
    "knee",
    "headache",
    "fever",
    "cold",
    "flu",
    "acidity",
    "bp",
    "cholesterol",
    "diabetes",
    "juice",
    "taking",
    "started",
    "remember",
    "mom",
    "dad",
    "grandpa",
    "grandma",
    "does",
    "do",
    "i",
    "her",
    "his",
    "their",
    "she",
    "he",
    "get",
    "use",
    "any",
}

BRAND_SIMILARITY_THRESHOLD = 0.52


def _trigrams(text: str) -> set[str]:
    """Return the set of 3-character trigrams of a normalized string."""
    s = f" {text.strip().lower()} "
    if len(s) < 3:
        return {s}
    return {s[i : i + 3] for i in range(len(s) - 2)}


def _resolve_brand_phrase(
    tools: MedClashTools, phrase: str
) -> dict[str, Any] | None:
    """Resolve a free-text brand phrase using Relate's `find_brand` vector search."""
    phrase = normalise_query(phrase)
    candidates = tools.find_brand(phrase, limit=5)
    if not candidates:
        return None

    phrase_key = normalize_key(phrase)
    # 1. Prefer exact key or strong prefix match, breaking ties by household popularity rank
    prefix_matches = [
        cand
        for cand in candidates
        if str(cand.get("key", "")) == phrase_key
        or (len(phrase_key) >= 4 and str(cand.get("key", "")).startswith(phrase_key))
    ]
    if prefix_matches:
        prefix_matches.sort(
            key=lambda c: (
                0 if str(c.get("key", "")) == phrase_key else 1,
                -int(c.get("popular") or 0),
                -float(c.get("score") or 0.0),
                str(c.get("name", "")),
            )
        )
        return prefix_matches[0]

    # 2. Fuzzy match: require both cosine score and real trigram overlap (prevents 64-dim hash collisions)
    top = candidates[0]
    score = float(top.get("score") or 0.0)
    if score >= BRAND_SIMILARITY_THRESHOLD and is_confident_match(phrase, str(top.get("key", "")), str(top.get("name", ""))):
        q_tri = _trigrams(phrase)
        c_tri = _trigrams(str(top.get("name", "")))
        overlap = len(q_tri & c_tri) / max(1, min(len(q_tri), len(c_tri)))
        if overlap >= 0.35:
            return top
    return None


def _known_people(tools: MedClashTools) -> list[str]:
    """Read known household person names from the Relate graph via `household_cabinet`."""
    rows = tools.household_cabinet("")
    return list(dict.fromkeys(str(r["person"]) for r in rows if r.get("person")))


FAMILY_ROLE_NAMES = {
    "mom",
    "dad",
    "grandpa",
    "grandma",
    "dadi",
    "nani",
    "dadaji",
    "nanaji",
    "dada",
    "nana",
    "papa",
    "mummy",
    "mummi",
    "maa",
    "ammi",
    "amma",
    "abba",
    "pitaji",
}

# Map Hindi, Telugu, and Hinglish kinship terms to canonical household Person names.
# If the mapped canonical name (e.g. "Grandma") is NOT present in the database,
# it is surfaced as an explicit unknown-person warning rather than silently ignored.
PERSON_KINSHIP_ALIASES: dict[str, str] = {
    # Grandpa
    "grandpa": "Grandpa",
    "grandfather": "Grandpa",
    "granddad": "Grandpa",
    "dadaji": "Grandpa",
    "dada": "Grandpa",
    "nanaji": "Grandpa",
    "nana": "Grandpa",
    "thatha": "Grandpa",
    "thatayya": "Grandpa",
    "tatayya": "Grandpa",
    "thaatha": "Grandpa",
    "tata": "Grandpa",
    "dadajee": "Grandpa",
    "grandpapa": "Grandpa",
    "తాతగారు": "Grandpa",
    "दादाजी": "Grandpa",
    "दादा": "Grandpa",
    "नानाजी": "Grandpa",
    "नाना": "Grandpa",
    "తాతయ్య": "Grandpa",
    "తాత": "Grandpa",
    # Grandma (unknown unless a Grandma node exists in the household graph)
    "grandma": "Grandma",
    "grandmother": "Grandma",
    "dadi": "Grandma",
    "dadiji": "Grandma",
    "nani": "Grandma",
    "naniji": "Grandma",
    "ammamma": "Grandma",
    "nanamma": "Grandma",
    "nannamma": "Grandma",
    "ammama": "Grandma",
    "nanumma": "Grandma",
    "दादी": "Grandma",
    "दादीजी": "Grandma",
    "नानी": "Grandma",
    "नानीजी": "Grandma",
    "నానమ్మ": "Grandma",
    "అమ్మమ్మ": "Grandma",
    # Mom
    "mom": "Mom",
    "mother": "Mom",
    "mummy": "Mom",
    "mummi": "Mom",
    "maa": "Mom",
    "ammi": "Mom",
    "amma": "Mom",
    "mummyji": "Mom",
    "माँ": "Mom",
    "मां": "Mom",
    "मम्मी": "Mom",
    "अम्मी": "Mom",
    "అమ్మ": "Mom",
    "మమ్మీ": "Mom",
    # Dad
    "dad": "Dad",
    "father": "Dad",
    "papa": "Dad",
    "pitaji": "Dad",
    "abba": "Dad",
    "nanna": "Dad",
    "nanna garu": "Dad",
    "daddy": "Dad",
    "पापा": "Dad",
    "पिताजी": "Dad",
    "अब्बा": "Dad",
    "నాన్న": "Dad",
    "నాన్నగారు": "Dad",
    "డాడీ": "Dad",
}

# Longer aliases first so "dadaji" matches before "dada"
_SORTED_KINSHIP_ALIASES = sorted(PERSON_KINSHIP_ALIASES.items(), key=lambda kv: -len(kv[0]))


def _match_alias_in_text(alias: str, text: str) -> bool:
    """Match an ASCII alias on word boundaries or a Devanagari/Telugu alias as a standalone token."""
    if alias.isascii():
        return re.search(rf"\b{re.escape(alias)}(?:'s)?\b", text, flags=re.IGNORECASE) is not None
    # For Indic scripts, check substring bordered by whitespace/punctuation/start/end
    return re.search(rf"(?:^|[\s?!.,;:'\"()]){re.escape(alias)}(?:$|[\s?!.,;:'\"()])", text) is not None


def _detect_person(question: str, people: list[str]) -> str | None:
    """Find a household member mentioned in the question (English, Hindi, Telugu, or Hinglish)."""
    q_lower = question.lower()
    for person in people:
        if re.search(rf"\b{re.escape(person.lower())}(?:'s)?\b", q_lower):
            return person
    known_by_lower = {p.lower(): p for p in people}
    for alias, canonical in _SORTED_KINSHIP_ALIASES:
        if _match_alias_in_text(alias, question) and canonical.lower() in known_by_lower:
            return known_by_lower[canonical.lower()]
    return None


def _detect_foods(question: str) -> list[str]:
    """Detect any known food/substance triggers mentioned in the question."""
    q_lower = question.lower()
    found: list[str] = []
    for phrase, key in FOOD_ALIASES.items():
        if re.search(rf"\b{re.escape(phrase)}\b", q_lower) and key not in found:
            found.append(key)
    return found


UNKNOWN_PERSON_RE = re.compile(
    r"\b(?:[Cc]an|[Cc]ould|[Ss]hould|[Mm]ay|[Dd]oes|[Ww]ill|[Kk]ya)\s+([A-Za-z][A-Za-z]{1,24})\s+"
    r"(?:take|have|drink|eat|use|start|add|le|kha|pee)\b"
    r"|\b([A-Z][A-Za-z]{1,24})'s\s+(?:cabinet|medicines?|pills?|tablets?)\b"
    r"|\b(?:for|about|of)\s+([A-Z][a-z]{2,24})\b(?!\s*\d)"
)


def _detect_unknown_person(question: str, known_people: list[str]) -> str | None:
    """Detect a named person or kinship alias in the question who is not in the household graph."""
    known_lower = {p.lower() for p in known_people}
    # 1. Check kinship aliases whose canonical person (e.g. Grandma for dadi/nani) isn't in DB
    for alias, canonical in _SORTED_KINSHIP_ALIASES:
        if _match_alias_in_text(alias, question) and canonical.lower() not in known_lower:
            return f"{alias} ({canonical})" if alias.lower() != canonical.lower() else canonical

    # 2. Check explicit English/Hinglish subject pattern ("Can UncleBob take...", "Kya Ramesh ... le...")
    m = UNKNOWN_PERSON_RE.search(question)
    if not m:
        return None
    cand = (m.group(1) or m.group(2) or m.group(3) or "").strip()
    if not cand:
        return None
    if cand.lower() in STOP_WORDS and cand.lower() not in FAMILY_ROLE_NAMES:
        return None
    if cand.lower() in known_lower:
        return None
    return cand


def _extract_candidate_phrases(
    question: str, person: str | None, foods: list[str], unknown_person: str | None = None
) -> list[str]:
    """Extract candidate brand-name phrases from a natural-language question."""
    cleaned = re.sub(r"[?!.,;()]", " ", question)
    if person:
        cleaned = re.sub(rf"\b{re.escape(person)}(?:'s)?\b", " ", cleaned, flags=re.IGNORECASE)
    if unknown_person:
        for part in re.findall(r"[A-Za-z]+", unknown_person):
            cleaned = re.sub(rf"\b{re.escape(part)}(?:'s)?\b", " ", cleaned, flags=re.IGNORECASE)
    # Strip any matched kinship aliases (e.g. dadaji, papa, mummy, dadi, nani) so they aren't searched as brands
    for alias, _canonical in _SORTED_KINSHIP_ALIASES:
        if alias.isascii():
            cleaned = re.sub(rf"\b{re.escape(alias)}(?:'s)?\b", " ", cleaned, flags=re.IGNORECASE)
        else:
            cleaned = cleaned.replace(alias, " ")
    # Also strip common Hinglish filler words
    for hinglish in ("kya", "le", "sakte", "sakti", "hain", "hai", "ko", "ke", "liye", "saath", "sath"):
        cleaned = re.sub(rf"\b{hinglish}\b", " ", cleaned, flags=re.IGNORECASE)
    for phrase in FOOD_ALIASES:
        cleaned = re.sub(rf"\b{re.escape(phrase)}\b", " ", cleaned, flags=re.IGNORECASE)

    # First check explicit "take X for/with" or "with X" patterns
    phrases: list[str] = []
    m_take = re.search(
        r"\b(?:take|taking|started|give|use|add)\s+([A-Za-z0-9 &\-]+?)(?:\s+(?:for|with|and|if|when|daily|today|tonight)\b|$)",
        cleaned,
        re.IGNORECASE,
    )
    if m_take:
        cand = m_take.group(1).strip()
        if cand:
            phrases.append(cand)

    # Split remaining tokens into contiguous non-stopword Latin/digit spans (handles Hinglish/Telugu mix)
    tokens = cleaned.split()
    has_ascii_word = any(re.search(r"[A-Za-z]", tok) for tok in tokens)
    span: list[str] = []
    for tok in tokens:
        low = tok.lower()
        is_non_ascii = not tok.isascii()
        if (low in STOP_WORDS and tok != "&") or (has_ascii_word and is_non_ascii):
            if span:
                phrases.append(" ".join(span))
                span = []
        else:
            span.append(tok)
    if span:
        phrases.append(" ".join(span))

    # Deduplicate while preserving order; drop pure "&" or empty
    out: list[str] = []
    for p in phrases:
        p = p.strip(" &-")
        if p and p.lower() not in STOP_WORDS and p not in out:
            out.append(p)
    return out


def _render_clash_lines(clashes: list[dict[str, Any]]) -> list[str]:
    """Format clash rows into plain-English evidence lines with exact Relate paths and sources."""
    lines: list[str] = []
    for idx, c in enumerate(clashes, start=1):
        ctype = c.get("clash_type", "clash")
        path_str = c.get("path_str", "")
        source = c.get("source") or "Curated graph source"

        if ctype == "duplicate_ingredient":
            total_mg = c.get("total_mg")
            max_mg = c.get("max_daily_mg")
            daily_mg = c.get("total_daily_mg")
            if daily_mg is not None:
                limit_part = f"; adult limit {max_mg} mg/day" if max_mg else ""
                dose_note = (
                    f" ({daily_mg} mg/day at stored doses; "
                    f"{c.get('mg1')} mg + {c.get('mg2')} mg = {total_mg} mg combined{limit_part})"
                )
            elif max_mg:
                dose_note = (
                    f" ({c.get('mg1')} mg + {c.get('mg2')} mg = {total_mg} mg combined; "
                    f"daily total unknown because no dose was entered; adult limit {max_mg} mg/day)"
                )
            else:
                dose_note = (
                    f" ({total_mg} mg combined; daily total unknown because no dose was entered)"
                )
            lines.append(
                f"{idx}. [DUPLICATE INGREDIENT] {c['brand1']} and {c['brand2']} both contain "
                f"{c['ingredient']}{dose_note}."
            )
        elif ctype == "same_class":
            lines.append(
                f"{idx}. [SAME DRUG CLASS] {c['brand1']} ({c['ingredient1']}) and "
                f"{c['brand2']} ({c['ingredient2']}) are both in class {c['drug_class']}."
            )
        elif ctype == "enzyme_clash":
            lines.append(
                f"{idx}. [ENZYME CLASH] {c['brand1']} ({c['substrate']}) is metabolized by "
                f"{c['enzyme']}, which {c['perpetrator']} {str(c.get('action', '')).lower()} "
                f"({c.get('strength', 'documented')})."
            )
        elif ctype == "direct_interaction":
            sev = str(c.get("severity", "documented")).upper()
            effect = c.get("effect", "Documented interaction.")
            lines.append(
                f"{idx}. [DIRECT INTERACTION - {sev}] {c['brand1']} ({c['ingredient1']}) + "
                f"{c['brand2']} ({c['ingredient2']}): {effect}"
            )
        elif ctype == "blocked_escape":
            explain = c.get("explain") or (
                f"All CYP clearance pathways ({c.get('enzyme', 'CYP')}) for {c['brand1']} "
                f"({c.get('substrate', '')}) are blocked."
            )
            lines.append(f"{idx}. [BLOCKED ESCAPE ROUTE - MAJOR] {explain}")
        else:
            lines.append(f"{idx}. [CLASH] {c}")

        lines.append(f"   Path:   {path_str}")
        lines.append(f"   Source: {source}")
    return lines


def _render_swap_lines(
    swaps: dict[str, list[dict[str, Any]]],
    key_to_name: dict[str, str] | None = None,
) -> list[str]:
    """Format `safer_swap` results (zero-clash alternatives via NOT EXISTS)."""
    if not swaps:
        return []
    key_to_name = key_to_name or {}
    lines = ["Alternatives with no clash found in our data (verified via NOT EXISTS):"]
    for flagged_key, cand_list in swaps.items():
        grouped: dict[str, dict[str, Any]] = {}
        for s in cand_list:
            bname = str(s["swap_brand"])
            if bname not in grouped:
                grouped[bname] = {
                    "ingredient": s.get("ingredient", ""),
                    "conditions": [],
                }
            cond = str(s.get("condition", ""))
            if cond and cond not in grouped[bname]["conditions"]:
                grouped[bname]["conditions"].append(cond)
        formatted = []
        for bname, info in list(grouped.items())[:3]:
            conds = "/".join(info["conditions"])
            formatted.append(f"{bname} ({info['ingredient']}, for {conds})")
        display_target = key_to_name.get(flagged_key, flagged_key)
        lines.append(f"  - Instead of {display_target}: {', '.join(formatted)}")
    return lines


def _render_swap_section(check: dict[str, Any], key_to_name: dict[str, str]) -> list[str]:
    """Swap lines, or the pharmacist refusal when the cabinet is high risk (`high_risk_cabinet.cypher`)."""
    refusal = check.get("swap_refusal")
    if refusal:
        return [f"Alternatives: {swap_refusal_text(refusal)}"]
    return _render_swap_lines(check["swaps"], key_to_name)


def answer_offline(question: str, tools: MedClashTools) -> dict[str, Any]:
    """Answer a caregiver question deterministically using ONLY Relate named queries."""
    q = question.strip()

    # 1. Check `remember` / household update intent ("Mom started Crocin Cold & Flu")
    m_rem = REMEMBER_RE.match(q)
    if m_rem:
        person_raw = m_rem.group("person").strip()
        brand_phrase = m_rem.group("brand").strip()
        people = _known_people(tools)
        person = next(
            (p for p in people if p.lower() == person_raw.lower()),
            person_raw.capitalize(),
        )
        matched = _resolve_brand_phrase(tools, brand_phrase)
        if not matched:
            text = (
                f"Verdict: {unknown_medicine_text(brand_phrase)} Nothing was recorded.\n\n"
                f"Disclaimer: {DISCLAIMER}"
            )
            return {
                "intent": "remember",
                "verdict": "NOT_FOUND",
                "text": text,
                "clashes": [],
                "swaps": {},
                "tool_trace": tools.tool_trace,
            }

        recorded = tools.remember_medicine(person, matched["key"])
        cabinet = tools.household_cabinet(person)
        brand_keys = [r["brand_key"] for r in cabinet]
        brand_names = [r["brand"] for r in cabinet]
        check = tools.check_cabinet(
            brand_keys, foods=[], candidate_brand=matched["key"], person=person
        )

        lines = [
            f"Recorded: ({recorded['person']})-[:TAKES]->({recorded['brand']}) persisted in {tools.db_path.name}.",
            f"{person}'s updated cabinet: {', '.join(brand_names)}",
            "",
        ]
        key_to_name = {r["brand_key"]: r["brand"] for r in cabinet}
        if check["clashes"]:
            lines.append(
                f"Verdict: CLASH FOUND ({len(check['clashes'])} graph path(s) after adding {recorded['brand']})."
            )
            lines.extend(_render_clash_lines(check["clashes"]))
            swap_lines = _render_swap_section(check, key_to_name)
            if swap_lines:
                lines.append("")
                lines.extend(swap_lines)
            verdict = "CLASH_FOUND"
        else:
            lines.append(
                f"Verdict: No clash found in our data after adding {recorded['brand']} to {person}'s cabinet."
            )
            verdict = "NO_CLASH_FOUND"

        lines.extend(["", f"Disclaimer: {DISCLAIMER}"])
        return {
            "intent": "remember",
            "verdict": verdict,
            "person": person,
            "recorded": recorded,
            "clashes": check["clashes"],
            "swaps": check["swaps"],
            "swap_refusal": check.get("swap_refusal"),
            "text": "\n".join(lines),
            "tool_trace": tools.tool_trace,
        }

    # 2. General caregiver question: identify person, foods, and candidate brands
    people = _known_people(tools)
    person = _detect_person(q, people)
    unknown_person = None if person else _detect_unknown_person(q, people)
    foods = _detect_foods(q)
    phrases = _extract_candidate_phrases(q, person, foods, unknown_person=unknown_person)

    resolved_brands: list[dict[str, Any]] = []
    unresolved_phrases: list[str] = []
    for ph in phrases:
        match = _resolve_brand_phrase(tools, ph)
        if match:
            if not any(b["key"] == match["key"] for b in resolved_brands):
                resolved_brands.append(match)
        else:
            unresolved_phrases.append(ph)

    cabinet_rows: list[dict[str, Any]] = []
    cabinet_keys: list[str] = []
    cabinet_names: list[str] = []
    if person:
        cabinet_rows = tools.household_cabinet(person)
        cabinet_keys = [r["brand_key"] for r in cabinet_rows]
        cabinet_names = [r["brand"] for r in cabinet_rows]

    unknown_note = (
        f"Unknown household member '{unknown_person}'. Known household members: "
        f"{', '.join(people) or 'none'}.\n"
        if unknown_person
        else ""
    )

    # If the user asked about an unknown brand and we have no foods or cabinet-only intent
    if unresolved_phrases and not resolved_brands and not foods:
        not_checked = "\n".join(f"Not checked: {unknown_medicine_text(ph)}" for ph in unresolved_phrases)
        text = (
            f"{unknown_note}{not_checked}\n"
            f"MedClash only answers from verified graph paths in {tools.db_path.name}.\n\n"
            f"Disclaimer: {DISCLAIMER}"
        )
        return {
            "intent": "unknown_brand",
            "verdict": "UNKNOWN_PERSON" if unknown_person else "NOT_FOUND",
            "person": person,
            "clashes": [],
            "swaps": {},
            "text": text,
            "tool_trace": tools.tool_trace,
        }

    all_brand_keys = list(dict.fromkeys(cabinet_keys + [b["key"] for b in resolved_brands]))
    if not all_brand_keys:
        text = (
            "Verdict: I found no path for that in my data (no recognized household member or medicine brand).\n\n"
            f"Disclaimer: {DISCLAIMER}"
        )
        return {
            "intent": "no_entities",
            "verdict": "UNKNOWN_PERSON" if unknown_person else "NOT_FOUND",
            "clashes": [],
            "swaps": {},
            "text": text,
            "tool_trace": tools.tool_trace,
        }

    candidate_key = resolved_brands[0]["key"] if resolved_brands else None
    check = tools.check_cabinet(
        all_brand_keys, foods=foods, candidate_brand=candidate_key, person=person or ""
    )

    header_lines: list[str] = []
    if person:
        header_lines.append(
            f"Household member: {person} (currently takes: {', '.join(cabinet_names) or 'none'})"
        )
    elif unknown_person:
        header_lines.append(
            f"Note: No household cabinet found for '{unknown_person}' in {tools.db_path.name} "
            "— checking only the named medicine(s)."
        )
    if resolved_brands:
        checked_str = ", ".join(b["name"] for b in resolved_brands)
        header_lines.append(f"Medicine(s) checked: {checked_str}")
    if foods:
        header_lines.append(f"Food/substance checked: {', '.join(foods)}")
    header_lines.extend(f"Not checked: {unknown_medicine_text(ph)}" for ph in unresolved_phrases)

    lines = list(header_lines)
    if lines:
        lines.append("")

    key_to_name = {r["brand_key"]: r["brand"] for r in cabinet_rows}
    for b in resolved_brands:
        key_to_name[b["key"]] = b["name"]

    if check["clashes"]:
        verdict = "CLASH_FOUND"
        lines.append(
            f"Verdict: CLASH FOUND — {len(check['clashes'])} graph path(s) detected."
        )
        lines.extend(_render_clash_lines(check["clashes"]))
        swap_lines = _render_swap_section(check, key_to_name)
        if swap_lines:
            lines.append("")
            lines.extend(swap_lines)
    elif not unknown_person:
        verdict = "NO_CLASH_FOUND"
        scope = "among the medicines checked (the rest were NOT checked) " if unresolved_phrases else ""
        lines.append(
            f"Verdict: No clash found in our data {scope}across duplicate ingredients, same drug class, "
            "CYP enzyme pathways, or documented direct interactions."
        )

    if unknown_person:
        verdict = "UNKNOWN_PERSON"
        known = ", ".join(people) or "none"
        lines.append("")
        lines.append(
            f"Verdict: Unknown household member '{unknown_person}' — no cabinet is stored in "
            f"{tools.db_path.name}, so MedClash cannot check for clashes against their current "
            f"medicines. Known household members: {known}. Ask about one of them, or record "
            "this person's medicines first (e.g. '<Name> started <Brand>')."
        )

    lines.extend(["", f"Disclaimer: {DISCLAIMER}"])
    return {
        "intent": "check",
        "verdict": verdict,
        "known_people": people,
        "person": person,
        "brands_checked": [b["name"] for b in resolved_brands],
        "foods_checked": foods,
        "clashes": check["clashes"],
        "swaps": check["swaps"],
        "swap_refusal": check.get("swap_refusal"),
        "text": "\n".join(lines),
        "tool_trace": tools.tool_trace,
    }


def build_evidence_payload(grounded: dict[str, Any]) -> dict[str, Any]:
    """Extract the compact, citation-bearing evidence payload passed to an LLM or TOON output."""
    return {
        "verdict": grounded.get("verdict"),
        "person": grounded.get("person"),
        "brands_checked": grounded.get("brands_checked", []),
        "foods_checked": grounded.get("foods_checked", []),
        "recorded": grounded.get("recorded"),
        "clashes": [
            {
                "clash_type": c.get("clash_type"),
                "path": c.get("path_str"),
                "source": c.get("source"),
                "effect": c.get("effect"),
                "total_mg": c.get("total_mg"),
                "max_daily_mg": c.get("max_daily_mg"),
            }
            for c in grounded.get("clashes", [])
        ],
        "swaps": grounded.get("swaps", {}),
        "swap_refusal": grounded.get("swap_refusal"),
    }


def answer_with_gemini(
    question: str,
    tools: MedClashTools,
    context_format: str = "toon",
) -> dict[str, Any]:
    """Optional `--gemini` mode: Gemini phrases the answer strictly from named-query tool results.

    Uses Relate-style TOON (`context_format="toon"`, default) for compact LLM context,
    measuring exact token savings against JSON in `result["context_stats"]`.
    """
    # Run deterministic graph queries first so every fact is 100% tool-grounded.
    grounded = answer_offline(question, tools)
    evidence_payload = build_evidence_payload(grounded)
    stats = compare_json_vs_toon(evidence_payload)
    grounded["context_format"] = context_format
    grounded["context_stats"] = {
        k: v for k, v in stats.items() if k != "toon_text"
    }

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        grounded["mode"] = "offline_fallback (GEMINI_API_KEY not set)"
        return grounded

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)

        if context_format == "json":
            serialized_context = json.dumps(evidence_payload, indent=2)
            fmt_label = "JSON"
        else:
            serialized_context = stats["toon_text"]
            fmt_label = "TOON (Token-Oriented Object Notation)"

        system_instruction = (
            "You are MedClash, a careful Indian household caregiver assistant. "
            "Rules you MUST obey without exception:\n"
            f"1. Only state facts present in the {fmt_label} tool output. Never invent medical facts.\n"
            "2. Quote every graph path verbatim from the `path` field and cite its `source`.\n"
            "3. Never use the word 'safe'. Say 'no clash found in our data' when clashes is empty.\n"
            "4. If verdict is NOT_FOUND, say the medicine is not in MedClash's data yet, so it was not checked.\n"
            f"5. End with the exact disclaimer: {DISCLAIMER}"
        )

        prompt = (
            f"<caregiver_question>{question}</caregiver_question>\n"
            f"<relate_tool_results format=\"{context_format}\">\n{serialized_context}\n</relate_tool_results>\n"
            "Write a clear, concise plain-English caregiver response quoting the exact paths and sources."
        )

        resp = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.1,
            ),
        )
        model_text = neutralize_safety_claims((resp.text or "").strip())
        if model_text and DISCLAIMER.lower() in model_text.lower():
            grounded["text"] = model_text
            grounded["mode"] = "gemini"
        elif model_text:
            grounded["text"] = f"{model_text}\n\nDisclaimer: {DISCLAIMER}"
            grounded["mode"] = "gemini"
        else:
            grounded["mode"] = "offline_fallback (empty Gemini response)"
    except Exception as exc:
        grounded["mode"] = f"offline_fallback ({type(exc).__name__})"

    return grounded


def format_explain_trace(trace: list[dict[str, Any]], db_path: Path) -> str:
    """Format the exact Relate Cypher queries, parameters, row counts, and timings."""
    total_ms = round(sum(float(step.get("elapsed_ms", 0.0)) for step in trace), 2)
    lines = [
        "",
        "=== Show Your Working: Relate Queries & Timings ===",
        f"Database: {db_path.name} | Queries executed: {len(trace)} | Total Relate time: {total_ms:.2f} ms",
    ]
    for idx, step in enumerate(trace, start=1):
        tool = step.get("tool", "unknown")
        ms = float(step.get("elapsed_ms", 0.0))
        rows = step.get("row_count", 0)
        params = json.dumps(step.get("params", {}), ensure_ascii=False)
        cypher = str(step.get("cypher", "")).strip()
        lines.append(f"\n[{idx}] {tool} — {ms:.2f} ms ({rows} row(s))")
        lines.append(f"    Params: {params}")
        if cypher:
            indented = "\n".join(f"    | {ln}" for ln in cypher.splitlines())
            lines.append("    Cypher:")
            lines.append(indented)
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="MedClash Caregiver Assistant (grounded in Relate graph paths)."
    )
    parser.add_argument(
        "question",
        nargs="*",
        help='Caregiver question or remember command, e.g. "Can Grandpa take Brufen for knee pain?"',
    )
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument(
        "--offline",
        action="store_true",
        default=True,
        help="Run fully offline with deterministic intent + templates (default, no API key).",
    )
    mode_group.add_argument(
        "--gemini",
        action="store_true",
        help="Use free-tier Gemini (GEMINI_API_KEY) to phrase tool-grounded answers.",
    )
    parser.add_argument("--db", default=None, help="Path to Relate .rl database file.")
    parser.add_argument("--queries-dir", default=None, help="Path to queries/ directory.")
    parser.add_argument("--json", action="store_true", help="Print full JSON result including tool trace.")
    parser.add_argument(
        "--toon",
        action="store_true",
        help="Print compact TOON (Token-Oriented Object Notation) evidence block for LLM context.",
    )
    parser.add_argument(
        "--context-format",
        choices=("toon", "json"),
        default="toon",
        help="Context serialization format for --gemini mode (default: toon).",
    )
    parser.add_argument(
        "--explain",
        action="store_true",
        help="Print the exact Relate Cypher queries, parameters, and execution timings.",
    )
    parser.add_argument(
        "--log",
        action="store_true",
        help="Persist an auditable (:CheckRun) provenance node and edges inside the .rl store.",
    )
    parser.add_argument(
        "--audit",
        action="store_true",
        help="Query and print persisted (:CheckRun) provenance history from the .rl store.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    with MedClashTools(db_path=args.db, queries_dir=args.queries_dir) as tools:
        if args.audit:
            runs = tools.audit_check_runs(limit=20)
            if args.json:
                print(json.dumps(runs, indent=2))
            else:
                print(f"=== MedClash (:CheckRun) Provenance Audit ({len(runs)} run(s)) ===")
                for r in runs:
                    print(
                        f"- [{r['ts']}] {r['run_id']} | verdict={r['verdict']} | "
                        f"person={r['person'] or '-'} | rules={r['rules_fired']} | "
                        f"brands={r['brands']}"
                    )
                    print(f"  Q: {r['question']}")
                    for p in r["paths"][:3]:
                        print(f"  Path: {p}")
            return 0

        question = " ".join(args.question).strip()
        if not question:
            parser.error("question is required unless --audit is specified")

        if args.gemini:
            result = answer_with_gemini(question, tools, context_format=args.context_format)
        else:
            result = answer_offline(question, tools)
            result["mode"] = "offline"
        result = localise_result(result, country_from_db_path(str(tools.db_path)))

        if args.log:
            clashes = result.get("clashes") or []
            rules_fired = list(dict.fromkeys(str(c.get("clash_type", "")) for c in clashes))
            paths = [str(c.get("path_str", "")) for c in clashes if c.get("path_str")]
            brand_keys = [
                normalize_key(b) for b in (result.get("brands_checked") or [])
            ]
            if result.get("recorded"):
                brand_keys.append(str(result["recorded"].get("brand_key", "")))
            result["check_run"] = tools.log_check_run(
                question=question,
                verdict=str(result.get("verdict", "")),
                person=result.get("person"),
                brand_keys=brand_keys,
                rules_fired=rules_fired,
                paths=paths,
            )

        if args.json:
            print(json.dumps(result, indent=2))
        elif args.toon:
            evidence = build_evidence_payload(result)
            print(format_evidence_toon(evidence))
        else:
            print(result["text"])
            if args.explain:
                print(format_explain_trace(result.get("tool_trace", []), tools.db_path))
    return 0


if __name__ == "__main__":
    sys.exit(main())
