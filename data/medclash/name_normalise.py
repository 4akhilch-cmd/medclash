"""Rewrite a spoken or non-Latin medicine name into the form the brand catalogue uses.

Runs BEFORE search and `pick_brand`; it never decides a match and never loosens
`name_match.py`. A wrong rewrite can only lead to "not checked", because `pick_brand` still
requires every word and whole number to be in the brand name.

* Spoken numbers: "dolo six fifty" -> "dolo 650", "crocin five hundred" -> "crocin 500".
* Abbreviations: "tylenol xs" -> "tylenol extra strength".
* Devanagari and Telugu letters -> a simple Latin phonetic spelling ("डोलो" -> "dolo").
"""

from __future__ import annotations

import unicodedata

ABBREVIATIONS: dict[str, str] = {"xs": "extra strength", "vit": "vitamin"}

_UNITS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13,
    "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19,
}  # fmt: skip
_TENS = {"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90}
_SCALES = {"hundred": 100, "thousand": 1000}
NUMBER_WORDS = frozenset(_UNITS) | frozenset(_TENS) | frozenset(_SCALES)
# A lone "one" is almost always the word ("One A Day"), not a strength.
LONE_WORD_KEEP = frozenset({"one"})
MAX_SINGLE_DIGIT = 9
HUNDRED = 100
TELUGU_TO_DEVANAGARI_SHIFT = 0x300
_TELUGU_RANGE = range(0x0C01, 0x0C4E)
_INDIC_RANGE = range(0x0900, 0x0980)

_CONSONANTS = dict(zip(
    "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह",
    ["k", "kh", "g", "gh", "ng", "ch", "chh", "j", "jh", "ny", "t", "th", "d", "dh", "n", "t", "th", "d", "dh", "n",
     "p", "ph", "b", "bh", "m", "y", "r", "l", "v", "sh", "sh", "s", "h"],
    strict=True,
))  # fmt: skip
_MATRAS = {"ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॆ": "e", "ॊ": "o"}
_VOWELS = {"अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऎ": "e", "ऒ": "o"}
_NASALS = {"ं": "n", "ँ": "n"}
_VIRAMA = "्"


def _to_devanagari(ch: str) -> str:
    """Map a Telugu letter onto the parallel Devanagari code point (the Indic blocks share a layout)."""
    cp = ord(ch)
    return chr(cp - TELUGU_TO_DEVANAGARI_SHIFT) if cp in _TELUGU_RANGE else ch


def _ascii_digit(ch: str) -> str:
    """Convert any Unicode decimal digit (Devanagari, Telugu) to an ASCII digit."""
    return str(unicodedata.digit(ch)) if ch.isdigit() else ch


def transliterate_indic(text: str) -> str:
    """Phonetic Latin spelling of Devanagari/Telugu text; other characters pass through."""
    chars = [_to_devanagari(_ascii_digit(c)) for c in text]
    out: list[str] = []
    for i, ch in enumerate(chars):
        nxt = chars[i + 1] if i + 1 < len(chars) else ""
        if ch in _CONSONANTS:
            out.append(_CONSONANTS[ch])
            joined = nxt in _MATRAS or nxt == _VIRAMA
            word_end = not nxt or ord(nxt) not in _INDIC_RANGE
            if not joined and not word_end:
                out.append("a")  # inherent vowel; dropped at the end of a word
        elif ch in _MATRAS:
            out.append(_MATRAS[ch])
        elif ch in _VOWELS:
            out.append(_VOWELS[ch])
        elif ch in _NASALS:
            out.append(_NASALS[ch])
        elif ch != _VIRAMA:
            out.append(ch)
    return "".join(out)


def _group_value(words: list[str]) -> int | None:
    """Value of one spoken number such as ['six', 'hundred', 'fifty'] (None if not a number)."""
    total, current = 0, 0
    for w in words:
        if w in _UNITS:
            current += _UNITS[w]
        elif w in _TENS:
            current += _TENS[w]
        elif w in _SCALES:
            current = max(current, 1) * _SCALES[w]
            if _SCALES[w] >= 1000:
                total, current = total + current, 0
        else:
            return None
    return total + current


def spoken_number(words: list[str]) -> int | None:
    """Convert spoken number words to an integer: 'six fifty' -> 650, 'six five zero' -> 650."""
    values = [_UNITS.get(w) for w in words]
    if len(words) > 1 and all(v is not None and v <= MAX_SINGLE_DIGIT for v in values):
        return int("".join(str(v) for v in values))  # digit by digit
    if len(words) == 2 and words[0] in _UNITS and _UNITS[words[0]] <= MAX_SINGLE_DIGIT and words[1] in _TENS:
        return _UNITS[words[0]] * HUNDRED + _TENS[words[1]]  # "six fifty"
    if len(words) == 3 and words[0] in _UNITS and words[1] in _TENS and words[2] in _UNITS:
        return _UNITS[words[0]] * HUNDRED + _TENS[words[1]] + _UNITS[words[2]]  # "one twenty five"
    return _group_value(words)


def replace_number_words(text: str) -> str:
    """Replace each run of spoken number words with its digits."""
    tokens = text.split()
    out: list[str] = []
    i = 0
    while i < len(tokens):
        j = i
        while j < len(tokens) and tokens[j].lower() in NUMBER_WORDS:
            j += 1
        words = [t.lower() for t in tokens[i:j]]
        value = None if j == i or (len(words) == 1 and words[0] in LONE_WORD_KEEP) else spoken_number(words)
        if value is None:
            out.append(tokens[i])
            i += 1
        else:
            out.append(str(value))
            i = j
    return " ".join(out)


def expand_abbreviations(text: str) -> str:
    """Expand whole-word abbreviations such as 'xs' -> 'extra strength'."""
    return " ".join(ABBREVIATIONS.get(t.lower(), t) for t in text.split())


def normalise_query(text: str) -> str:
    """Spoken/Indic/abbreviated medicine name -> catalogue-style Latin text (idempotent)."""
    latin = transliterate_indic(text.strip())
    return expand_abbreviations(replace_number_words(latin)).strip()
