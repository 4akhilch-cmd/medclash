"""Decide whether a search hit really is the medicine the user typed.

Search scores alone cannot tell a typo ("Sinarast") from a different product: a nonsense name
still gets a vector score near 0.8, and a shared number ("Paracetamol 500" vs "Azithral 500")
gives a full-text hit. A wrong match is worse than no match, because it invents clashes for a
medicine the person does not take. So a hit is accepted only when every word the user typed
appears in the brand's name or key, allowing one small typo in words of five letters or more.
Anything else is reported as "not checked".
"""

from __future__ import annotations

import re
from difflib import SequenceMatcher

# Dose units and pack words carry no identity; "Eliquis 5mg" should match "eliquis5".
UNIT_WORDS = frozenset({"mg", "mcg", "ml", "g", "iu", "tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "capsules"})
TYPO_MIN_LEN = 5
TYPO_MIN_RATIO = 0.8

_TOKEN_RE = re.compile(r"[a-z]+|\d+(?:\.\d+)?")


def query_tokens(text: str) -> list[str]:
    """Latin letter runs and numbers from the query, minus unit words."""
    return [t for t in _TOKEN_RE.findall(text.lower()) if t not in UNIT_WORDS]


def _compact(text: str) -> str:
    return re.sub(r"[^a-z0-9.]", "", text.lower())


def _numbers(*texts: str) -> set[str]:
    return {n for t in texts for n in re.findall(r"\d+(?:\.\d+)?", t)}


def _token_in(token: str, haystack: str, numbers: set[str]) -> bool:
    if token[0].isdigit():
        return token in numbers  # whole numbers only: "50" must not match "650"
    if token in haystack:
        return True
    if len(token) < TYPO_MIN_LEN:
        return False
    width = len(token)
    return any(
        SequenceMatcher(None, token, haystack[i : i + width]).ratio() >= TYPO_MIN_RATIO
        for i in range(max(1, len(haystack) - width + 1))
    )


def is_confident_match(query: str, brand_key: str, brand_name: str = "") -> bool:
    """True when every typed word appears (or nearly appears) in the brand's key or name."""
    tokens = query_tokens(query)
    if not tokens:
        return False
    haystack = re.sub(r"\d", "", _compact(brand_key) + " " + _compact(brand_name))
    numbers = _numbers(brand_key, brand_name)
    return all(_token_in(t, haystack, numbers) for t in tokens)



def _extra_letters(query: str, brand_name: str) -> int:
    """Letters in the brand name beyond the typed words, ignoring numbers and units."""
    name_letters = sum(len(t) for t in re.findall(r"[a-z]+", brand_name.lower()) if t not in UNIT_WORDS)
    typed_letters = sum(len(t) for t in query_tokens(query) if not t[0].isdigit())
    return max(0, name_letters - typed_letters)


def pick_brand(query: str, hits: list[dict]) -> tuple[str | None, list[str]]:
    """Choose the brand a typed name means, or (None, choices) when it is unknown or ambiguous.

    Accepted: the only confident hit, or the only confident hit with no extra words ("Dolo" ->
    "Dolo 650", not "Dolopar"). A bare family name with several real products ("Tylenol": Regular,
    Extra Strength, PM, Cold + Flu, with Codeine ...) is ambiguous: guessing would invent clashes,
    so the caller reports it as not checked and lists the choices.
    """
    confident = [h for h in hits if is_confident_match(query, str(h.get("key", "")), str(h.get("name", "")))]
    if len(confident) == 1:
        return str(confident[0]["key"]), []
    plain = [h for h in confident if _extra_letters(query, str(h.get("name", ""))) == 0]
    if len(plain) == 1:
        return str(plain[0]["key"]), []
    return None, [str(h.get("name", "")) for h in confident[:5]]
