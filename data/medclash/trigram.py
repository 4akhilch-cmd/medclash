"""64-dim L2-normalised MD5 character-trigram vector for fuzzy brand search.

Exact algorithmic match with `web/src/trigram.ts`:
- Lowercase and strip whitespace, pad with two spaces on each side (`f"  {clean}  "`).
- Slide a 3-character window, hash each trigram with MD5, bucket via `digest[15] & 63`
  (identical to `int(hexdigest, 16) % 64`).
- L2-normalise and round each coordinate to 6 decimal places.
"""

from __future__ import annotations

import hashlib
import math
import re

DIM = 64


def normalize_key(name: str) -> str:
    """Lowercase string with all whitespace removed."""
    return re.sub(r"\s+", "", name.lower())


def trigram_vector(text: str, dims: int = DIM) -> list[float]:
    """Compute a 64-dim L2-normalised character-trigram hash vector."""
    clean = text.strip().lower()
    vec = [0.0] * dims
    if not clean:
        return vec

    padded = f"  {clean}  "
    for i in range(len(padded) - 2):
        tri = padded[i : i + 3]
        digest = hashlib.md5(tri.encode("utf-8")).digest()
        bucket = digest[15] & (dims - 1)
        vec[bucket] += 1.0

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0.0:
        vec = [round(v / norm, 6) for v in vec]
    return vec
