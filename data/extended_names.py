"""Display name tidying, de-shouting, store-code stripping, and form classification."""

from __future__ import annotations

import json
import re
from typing import Any

try:
    from extended_mapping import IN_NAME_FORM_STRIP, clean_number
except ImportError:
    from data.extended_mapping import IN_NAME_FORM_STRIP, clean_number

MAX_NAME_LEN = 60

US_EXCLUDED_FORMS = frozenset({
    "KIT", "GAS", "MOUTHWASH", "RINSE", "PASTE, DENTIFRICE", "GEL, DENTIFRICE",
    "SWAB", "SPONGE", "CREAM", "OINTMENT", "PASTE",
})

KEEP_UPPER_WORDS = frozenset({
    "ER", "XR", "SR", "DR", "CR", "XL", "LA", "IR", "OD", "DT", "MD", "EC",
    "PM", "AM", "DM", "PE", "HFA", "OTC", "HBP", "HCTZ", "HCT", "CVS", "DG",
    "NSAID", "IB", "AD", "DS", "HS", "II", "III", "IV", "CD", "CC", "MR",
    "PR", "TR", "SA", "AF", "LS", "CV", "AV", "TZ", "OZ", "MX", "FX", "LC",
    "AZ", "TM", "CH", "AT", "GP", "MF", "AP", "SP", "DP", "TP", "LP", "MT",
    "CT", "RT", "QT", "NT", "PT", "XT", "HT", "LT", "FT", "EZ", "B1", "B2",
    "B3", "B6", "B12", "D3", "K2", "COQ10", "PEG", "USP", "NF", "BP", "IP",
    "HCL", "HEB", "USA", "QCH", "GDC", "EQU", "CVP", "BD", "TD", "ODT",
    "ADHD", "CP", "DX", "EX", "FB", "FM", "GT", "HD", "HP", "LN", "LR",
    "MG", "MV", "NS", "NU", "OK", "PG", "RD", "RF", "RX", "SF", "SL", "SM",
    "ST", "SV", "TH", "TL", "TS", "TX", "VS", "VT", "XS", "ZK", "ZM", "ZP",
    "ZS", "ZX",
})
LOWER_CONNECTORS = frozenset({"and", "of", "with", "for", "in", "by", "or", "to", "plus", "w/"})
UNIT_TOKENS_UPPER = frozenset({
    "MG", "MCG", "UG", "GM", "ML", "IU", "HR", "HRS", "XR", "XL", "SR",
    "ER", "DR", "CR", "PR", "DT", "MD", "OD", "DS", "LA", "IR", "MR", "TR",
    "DM", "PE", "PM", "AM", "EC", "OZ", "CT", "MEQ",
})

IN_BLOCKED_FORM_TERMS: tuple[str, ...] = (
    "injection", "inj ", "infusion", "cream", "ointment", "lotion", "soap",
    "shampoo", "suppositor", "vaginal", "rectal", "patch", "syringe",
    "eye drop", "eye ointment", "eye gel", "eye/ear", "ear drop", "ophthalmic",
    "opthalmic", "otic", "nasal", "mouth wash", "mouthwash", "gargle",
    "mouth paint", "dental", "dusting", "pessar", "combikit", "kit",
    "tablet vt", "enema", "body wash", "face wash", "hand wash", "liniment",
    "balm", "paste", "swab", "implant", "scrub", "foam", "emulsion",
    "topical", "roll-on", "roll on", "paint", "spray", "oil", "prefilled",
    "vial of", "ampoule of", "tube of", "oral gel", "gel ",
)

IN_ALLOWED_PACK_FORMS: dict[str, str] = {
    "tablet": "tablet", "tablets": "tablet", "tablet sr": "tablet",
    "tablet er": "tablet", "tablet xr": "tablet", "tablet cr": "tablet",
    "tablet pr": "tablet", "tablet dr": "tablet", "tablet dt": "tablet",
    "tablet md": "tablet", "tablet mr": "tablet", "tablet ir": "tablet",
    "tablet xl": "tablet", "tablet tr": "tablet", "chewable tablet": "tablet",
    "chewable tablets": "tablet", "effervescent tablet": "tablet",
    "effervescent tablets": "tablet", "dispersible tablet": "tablet",
    "mouth dissolving tablet": "tablet", "pill": "tablet", "pills": "tablet",
    "capsule": "capsule", "capsules": "capsule", "capsule sr": "capsule",
    "capsule er": "capsule", "capsule xr": "capsule", "capsule cr": "capsule",
    "capsule pr": "capsule", "capsule dr": "capsule", "capsule mr": "capsule",
    "capsule ir": "capsule", "capsule tr": "capsule", "capsule xl": "capsule",
    "soft gelatin capsule": "capsule", "soft gelatin capsules": "capsule",
    "softgel": "capsule", "softgels": "capsule",
    "syrup": "syrup", "dry syrup": "syrup", "expectorant": "syrup",
    "linctus": "syrup", "elixir": "syrup",
    "oral suspension": "suspension", "suspension": "suspension",
    "powder for oral suspension": "suspension",
    "oral solution": "solution", "oral liquid": "liquid", "liquid": "liquid",
    "oral drops": "drops", "lozenge": "lozenge", "lozenges": "lozenge",
    "ozenges": "lozenge", "pastille": "lozenge", "pastilles": "lozenge",
    "disintegrating strip": "strip", "disintegrating strips": "strip",
    "oral strip": "strip", "oral strips": "strip",
    "granules": "granules", "sachet": "powder", "sachets": "powder",
    "oral powder": "powder", "powder for oral solution": "powder",
    "inhaler": "inhaler", "mdi inhaler": "inhaler", "dry powder inhaler": "inhaler",
    "mdi transhaler": "inhaler", "transhaler": "inhaler", "autohaler": "inhaler",
    "rotacaps": "inhaler", "rotacap": "inhaler", "respules": "inhaler",
    "respule": "inhaler", "respicaps": "inhaler", "respicap": "inhaler",
    "transcaps": "inhaler", "transcap": "inhaler",
    "solution for inhalation": "inhaler", "inhalation solution": "inhaler",
    "inhalation capsule": "inhaler", "inhalation powder": "inhaler",
}


def strip_store_codes(name: str) -> str:
    """Remove NDCs, store SKU codes, and pack counts without altering strengths."""
    text = re.sub(r"\b\d{4,5}-\d{3,4}(?:-\d{1,2})?\b", "", name)
    text = re.sub(r",?\s*\b(?:item|sku|ndc)\s+[A-Z0-9-]+\b", "", text, flags=re.I)
    text = re.sub(r",?\s*\b\d+\s*(?:ct|count|oz)\b", "", text, flags=re.I)

    def _drop_sku(match: re.Match[str]) -> str:
        tok = match.group(0)
        letters = re.sub(r"^\d+", "", tok)
        return tok if letters in UNIT_TOKENS_UPPER else ""

    text = re.sub(r"\b\d{3}[A-Z]{2,3}\b", _drop_sku, text)
    text = re.sub(r"\s*,\s*$", "", text)
    return re.sub(r"\s+", " ", text).strip(" ,;-")


def _format_token(tok: str, is_first: bool, all_lower: bool) -> str:
    """Format a single word token while preserving strengths and acronyms."""
    if re.match(r"^[\d.]+(?:mg|mcg|ug|g|gm|ml|hr|hrs|iu|meq|%)?$", tok, re.I):
        return re.sub(r"(MG|MCG|UG|GM|ML|IU|MEQ)$", lambda m: m.group(1).lower(), tok)
    if "-" in tok:
        parts = tok.split("-")
        return "-".join(_format_token(p, is_first and i == 0, all_lower) for i, p in enumerate(parts))
    upper = tok.upper()
    if not is_first and tok.lower() in LOWER_CONNECTORS:
        return tok.lower()
    if upper in KEEP_UPPER_WORDS and (tok.isupper() or len(tok) <= 3):
        return upper
    if tok.isupper() and len(tok) >= 2:
        return tok.capitalize()
    if all_lower and tok.islower():
        return tok.capitalize()
    return tok


def deshout_name(name: str) -> str:
    """Convert ALL-CAPS or all-lower brand names to tidy title case without changing strengths."""
    text = re.sub(r"\s+", " ", name).strip()
    if not text:
        return ""
    alpha = [c for c in text if c.isalpha()]
    all_lower = bool(alpha) and all(c.islower() for c in alpha)
    words = text.split(" ")
    return " ".join(_format_token(w, i == 0, all_lower) for i, w in enumerate(words))


def _trim_words(text: str, limit: int) -> str:
    """Trim text cleanly at a word boundary to stay within limit."""
    if len(text) <= limit:
        return text
    cut = text[:limit].rstrip(" ,;-/")
    if " " in cut and len(text) > limit and text[limit] != " ":
        cut = cut.rsplit(" ", 1)[0].rstrip(" ,;-/")
    return cut or text[:limit]


def truncate_name(base: str, suffix: str, limit: int = MAX_NAME_LEN) -> str:
    """Combine base and strength suffix within limit without ever altering suffix."""
    candidate = f"{base} {suffix}".strip() if suffix else base.strip()
    if len(candidate) <= limit:
        return candidate
    if not suffix:
        return _trim_words(base, limit)
    budget = limit - len(suffix) - 1
    if budget < 6:
        return _trim_words(base, limit)
    return f"{_trim_words(base, budget)} {suffix}"


def _format_strength_suffix(
    ings: list[tuple[str, float | int | None]],
    display_by_key: dict[str, str],
    order_known: bool,
) -> str:
    """Build a compact strength suffix for US display names."""
    if len(ings) == 1:
        key, mg = ings[0]
        disp = display_by_key.get(key, "")
        if mg is not None:
            return disp if "mcg" in disp else f"{mg:g} mg"
        return disp
    if not order_known or not (2 <= len(ings) <= 3):
        return ""
    mgs = [mg for _, mg in ings]
    if not all(mg is not None for mg in mgs):
        return ""
    disps = [display_by_key.get(k, "") for k, _ in ings]
    if all(d.endswith(" mcg") for d in disps):
        vals = "/".join(f"{clean_number(float(mg) * 1000.0):g}" for mg in mgs if mg is not None)
        return f"{vals} mcg"
    vals = "/".join(f"{mg:g}" for mg in mgs if mg is not None)
    return f"{vals} mg"


def _name_has_strength(name: str, suffix: str) -> bool:
    """Return True if the numeric strength from suffix is already present in name."""
    if not suffix:
        return True
    nums = re.findall(r"[\d.]+", suffix)
    if not nums:
        return True
    return all(re.search(rf"(?<!\d){re.escape(n)}(?!\d)", name) for n in nums)


def tidy_us_name(
    raw_name: str,
    ings: list[tuple[str, float | int | None]],
    display_by_key: dict[str, str],
    order_known: bool = True,
) -> str:
    """Clean a US brand/generic name, remove shouting and store codes, and add strength."""
    text = raw_name.strip()
    if "- " in text and re.search(r"\b(?:tablet|capsule|solution|suspension)\b", text.split("- ", 1)[1], re.I):
        text = text.split("- ", 1)[0].strip()
    if len(text) > 50 and len(ings) == 1 and ings[0][0] == "amphetamine":
        ext = " ER" if "extended" in text.lower() else ""
        text = f"Amphetamine Mixed Salts{ext}"
    base = deshout_name(strip_store_codes(text))
    suffix = _format_strength_suffix(ings, display_by_key, order_known)
    if _name_has_strength(base, suffix):
        suffix = ""
    return truncate_name(base, suffix, MAX_NAME_LEN)


def tidy_in_name(raw_name: str) -> str:
    """Clean an India brand name, de-shout, strip redundant Tablet/Capsule word, max 60 chars."""
    cleaned = IN_NAME_FORM_STRIP.sub("", raw_name.strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,;-")
    cleaned = deshout_name(strip_store_codes(cleaned))
    return _trim_words(cleaned, MAX_NAME_LEN)


def us_form_from_dosage(dosage_form: str) -> str | None:
    """Normalise an openFDA dosage_form to a short display form or None if excluded."""
    df = dosage_form.strip().upper()
    if not df or df in US_EXCLUDED_FORMS or "KIT" in df or "INJECTION" in df:
        return None
    mapping = (
        ("TABLET", "tablet"), ("CAPSULE", "capsule"), ("INHAL", "inhaler"),
        ("AEROSOL", "inhaler"), ("POWDER, METERED", "inhaler"),
        ("SPRAY, METERED", "inhaler"), ("SYRUP", "syrup"),
        ("SUSPENSION", "suspension"), ("SOLUTION", "solution"),
        ("ELIXIR", "liquid"), ("LIQUID", "liquid"), ("CONCENTRATE", "liquid"),
        ("POWDER", "powder"), ("GRANULE", "granules"), ("LOZENGE", "lozenge"),
        ("PASTILLE", "lozenge"), ("GUM", "gum"), ("FILM", "strip"),
        ("STRIP", "strip"), ("SPRAY", "spray"), ("PELLET", "capsule"),
        ("PILL", "tablet"), ("CHEWABLE", "chewable"), ("DROPS", "drops"),
    )
    for prefix, form in mapping:
        if prefix in df:
            return form
    return None


def in_form_from_row(name: str, pack_label: str) -> str | None:
    """Return normalised oral/inhaled form for an India CSV row, or None to drop."""
    pl = pack_label.strip().lower()
    nl = name.strip().lower()
    combined = f" {nl} {pl} "
    if any(term in combined for term in IN_BLOCKED_FORM_TERMS):
        return None
    m = re.search(r"\bof\s+[\d.]+\s*(?:ml|gm|g|mg|mcg|l|kg|iu)?\s*(.+)$", pl)
    tail = m.group(1).strip() if m else pl
    if tail == "powder" and pl.startswith("sachet "):
        return "powder"
    if tail in ("drop", "drops") and ("oral" in nl or "paediatric" in nl or "pediatric" in nl):
        return "drops"
    return IN_ALLOWED_PACK_FORMS.get(tail)


def is_us_expired(record: dict[str, Any], ref_date: str) -> bool:
    """Return True if an openFDA listing or marketing end date precedes ref_date."""
    exp = (record.get("listing_expiration_date") or "").strip()
    if exp and len(exp) == 8 and exp < ref_date:
        return True
    end = (record.get("marketing_end_date") or "").strip()
    return bool(end and len(end) == 8 and end < ref_date)


def shard_char(name: str) -> str:
    """Return shard name: first lower-cased char if ASCII a-z, else '0'."""
    ch = name[:1].lower()
    return ch if "a" <= ch <= "z" else "0"


def serialize_shard(rows: list[list[Any]]) -> bytes:
    """Serialize a shard payload as compact UTF-8 JSON bytes."""
    return json.dumps({"v": 1, "rows": rows}, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def fit_shard_under_limit(
    rows_with_rank: list[tuple[list[Any], int]], max_bytes: int
) -> tuple[list[list[Any]], int]:
    """Keep all rows if under max_bytes, else keep highest-ranked rows fitting under max_bytes."""
    all_rows = sorted((r for r, _ in rows_with_rank), key=lambda r: (r[1], r[0]))
    if len(serialize_shard(all_rows)) < max_bytes:
        return all_rows, 0
    prioritized = sorted(rows_with_rank, key=lambda x: (-x[1], len(x[0][1]), x[0][1], x[0][0]))
    kept: list[list[Any]] = []
    size = len(b'{"v":1,"rows":[]}')
    for row, _ in prioritized:
        row_bytes = len(json.dumps(row, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))
        extra = row_bytes + (1 if kept else 0)
        if size + extra >= max_bytes:
            continue
        kept.append(row)
        size += extra
    kept.sort(key=lambda r: (r[1], r[0]))
    return kept, len(rows_with_rank) - len(kept)
