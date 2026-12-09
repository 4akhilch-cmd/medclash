"""TOON (Token-Oriented Object Notation) encoder matching Relate CLI's `--toon` wire format.

Relate's `--toon` mode emits compact tabular blocks:
    rows[N]{col1,col2,...}:
      val1,val2,...

Using TOON instead of JSON for LLM context eliminates repeated key names, braces,
and quotes across every clash and swap row, cutting prompt tokens significantly
without losing any graph path or citation data.
"""

from __future__ import annotations

import json
import math
import re
from typing import Any


def _toon_cell(value: Any) -> str:
    """Format one scalar/list value for a TOON row, quoting only when needed."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (list, dict)):
        raw = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    else:
        raw = str(value).replace("\r\n", " ").replace("\n", " ").strip()
    if not raw:
        return ""
    if any(ch in raw for ch in (",", '"', "\t")) or raw.startswith(" ") or raw.endswith(" "):
        escaped = raw.replace('"', '""')
        return f'"{escaped}"'
    return raw


def encode_toon_table(
    name: str, columns: list[str], rows: list[dict[str, Any]]
) -> str:
    """Encode a list of uniform dicts into a Relate-style TOON block."""
    header = f"{name}[{len(rows)}]{{{','.join(columns)}}}:"
    if not rows:
        return header
    lines = [header]
    for row in rows:
        vals = [_toon_cell(row.get(col)) for col in columns]
        lines.append("  " + ",".join(vals))
    return "\n".join(lines)


def format_evidence_toon(evidence: dict[str, Any]) -> str:
    """Serialize MedClash caregiver evidence payload into compact TOON for LLM context."""
    sections: list[str] = []

    meta_pairs = [
        ("verdict", evidence.get("verdict")),
        ("person", evidence.get("person")),
        ("brands_checked", ";".join(evidence.get("brands_checked") or [])),
        ("foods_checked", ";".join(evidence.get("foods_checked") or [])),
    ]
    if evidence.get("recorded"):
        rec = evidence["recorded"]
        meta_pairs.append(("recorded", f"{rec.get('person')}->TAKES->{rec.get('brand')}"))

    meta_lines = ["meta:"]
    for k, v in meta_pairs:
        if v is not None and v != "":
            meta_lines.append(f"  {k}: {_toon_cell(v)}")
    sections.append("\n".join(meta_lines))

    clashes = evidence.get("clashes") or []
    clash_cols = ["clash_type", "path", "source", "effect", "total_mg", "max_daily_mg"]
    sections.append(encode_toon_table("clashes", clash_cols, clashes))

    swaps_dict = evidence.get("swaps") or {}
    swap_rows: list[dict[str, Any]] = []
    for target_key, candidates in swaps_dict.items():
        for cand in candidates:
            swap_rows.append(
                {
                    "instead_of": target_key,
                    "swap_brand": cand.get("swap_brand", ""),
                    "ingredient": cand.get("ingredient", ""),
                    "condition": cand.get("condition", ""),
                }
            )
    swap_cols = ["instead_of", "swap_brand", "ingredient", "condition"]
    sections.append(encode_toon_table("swaps", swap_cols, swap_rows))

    return "\n".join(sections)


def estimate_tokens(text: str) -> int:
    """Estimate LLM token count deterministically (uses tiktoken if available, else BPE heuristic)."""
    try:
        import tiktoken  # type: ignore[import-not-found]

        enc = tiktoken.get_encoding("cl100k_base")
        return len(enc.encode(text))
    except Exception:
        # Standard BPE approximation: count word/number runs and punctuation clusters,
        # blended with UTF-8 char/4 floor to stay close to cl100k_base without external deps.
        pieces = re.findall(r"[A-Za-z0-9_]+|[^\sA-Za-z0-9_]", text)
        char_est = math.ceil(len(text) / 4.0)
        return max(1, round((len(pieces) + char_est) / 2.0))


def compare_json_vs_toon(
    evidence: dict[str, Any],
) -> dict[str, Any]:
    """Compare pretty JSON, compact JSON, and TOON sizes for an evidence payload."""
    json_pretty = json.dumps(evidence, indent=2, ensure_ascii=False)
    json_compact = json.dumps(evidence, separators=(",", ":"), ensure_ascii=False)
    toon_text = format_evidence_toon(evidence)

    tok_pretty = estimate_tokens(json_pretty)
    tok_compact = estimate_tokens(json_compact)
    tok_toon = estimate_tokens(toon_text)

    savings_vs_pretty = round((1.0 - tok_toon / max(1, tok_pretty)) * 100.0, 1)
    savings_vs_compact = round((1.0 - tok_toon / max(1, tok_compact)) * 100.0, 1)

    return {
        "toon_text": toon_text,
        "json_pretty_chars": len(json_pretty),
        "json_compact_chars": len(json_compact),
        "toon_chars": len(toon_text),
        "json_pretty_tokens": tok_pretty,
        "json_compact_tokens": tok_compact,
        "toon_tokens": tok_toon,
        "token_savings_vs_pretty_pct": savings_vs_pretty,
        "token_savings_vs_compact_pct": savings_vs_compact,
    }
