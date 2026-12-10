"""Output filter: MedClash never calls a medicine "safe" and never recommends taking one.

A graph with no clash path only proves the absence of a *known* clash in our data, so model
output is rewritten before it reaches a caregiver. English, Hindi and Telugu phrasings are
covered; the replacements reuse the web app's translations of "No clash found in our data".
"""

from __future__ import annotations

import re

NOT_FLAGGED = "not flagged in our data"
HI_NO_CLASH = "हमारे डेटा में कोई टकराव नहीं मिला"
TE_NO_CLASH = "మా డేటాలో ఎటువంటి ఔషధ ఘర్షణ కనబడలేదు"


def _at_sentence_start(m: re.Match[str]) -> bool:
    before = m.string[: m.start()].rstrip()
    return not before or before.endswith((".", "!", "?", ":", "\n"))


def _ask_pharmacist(m: re.Match[str]) -> str:
    text = "you could ask a pharmacist about taking"
    return text.capitalize() if _at_sentence_start(m) else text


def _safer_choice(m: re.Match[str]) -> str:
    article, noun = m.group(1), m.group(2)
    if article:
        new_article = "an" if noun[0].lower() in "aeiou" else "a"
        article = (new_article.capitalize() if article[0].isupper() else new_article) + " "
    return f"{article or ''}{noun} with no clash found in our data"


# Ordered: specific phrases first, the bare word last.
_RULES: tuple[tuple[re.Pattern[str], object], ...] = (
    (re.compile(r"\b(?:I|we)\s+(?:would\s+)?recommend\s+(?:that\s+)?you\s+take\b", re.I), _ask_pharmacist),
    (
        re.compile(r"\b(?:completely\s+|perfectly\s+|totally\s+|very\s+)?safe(?:ly)?\s+to\s+(?:take|use|combine|give|mix)\b", re.I),
        NOT_FLAGGED,
    ),
    (re.compile(r"\b(?:(an?)\s+)?safer\s+(option|alternative|choice|swap)\b", re.I), _safer_choice),
    (re.compile(r"\bsafer\b", re.I), "with fewer clashes in our data"),
    (re.compile(r"\b(?:completely|perfectly|totally|very)\s+safe\b", re.I), NOT_FLAGGED),
    (re.compile(r"\bsafe\b", re.I), NOT_FLAGGED),
    (re.compile(r"(?:पूरी\s*तरह\s*)?सुरक्षित\s*(?:है|हैं)?"), HI_NO_CLASH),
    (re.compile(r"సురక్షిత(?:ం|మైన|మే)?"), TE_NO_CLASH),
)


def neutralize_safety_claims(text: str) -> str:
    """Rewrite "safe" / "safer" / "recommend you take" (en, hi, te) into neutral, data-scoped wording."""
    for pattern, replacement in _RULES:
        text = pattern.sub(replacement, text)  # type: ignore[arg-type]
    return text
