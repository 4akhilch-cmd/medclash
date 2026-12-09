"""One-command Obsidian Markdown vault export of a MedClash household with `[[wikilinks]]`.

Supports two modes:
  1. Curated Household Vault (default): writes clean, human-readable Obsidian Markdown
     notes with YAML frontmatter and `[[wikilinks]]` for each household member, their
     Indian medicine brands, active ingredients, CYP enzymes, drug classes, active clashes,
     and `SPACE_APART` dose-spacing rules — ready to open directly in Obsidian.
  2. Native Relate v1.6.0 Markdown Snapshot (`--native`): invokes Relate's built-in
     `relate clone --to-snapshot-format markdown` to export the entire `.rl` store as a
     Relate-queryable Markdown vault.

Examples:
    python scripts/export_vault.py --out ./family-vault
    python scripts/export_vault.py --person Grandpa --out ./grandpa-vault
    python scripts/export_vault.py --native --out ./relate-markdown-vault
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

import relate

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.mcp_smoke import find_relate_binary, resolve_db
from agent.tools import DISCLAIMER, MedClashTools


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*]+', "-", name).strip()
    return cleaned or "unnamed"


def export_native_markdown_vault(db_path: Path, out_dir: Path) -> dict[str, Any]:
    """Run Relate v1.6.0's native `relate clone --to-snapshot-format markdown`."""
    relate_bin = find_relate_binary()
    out_dir = out_dir.resolve()
    if out_dir.exists():
        shutil.rmtree(out_dir)
    cmd = [relate_bin, "clone", "--to-snapshot-format", "markdown", str(db_path), str(out_dir)]
    subprocess.run(cmd, check=True, capture_output=True, text=True)
    md_files = list(out_dir.rglob("*.md"))
    return {
        "mode": "native_relate_markdown",
        "out_dir": str(out_dir),
        "markdown_files": len(md_files),
    }


def export_household_vault(
    db_path: Path,
    out_dir: Path,
    person: str = "",
) -> dict[str, Any]:
    """Export a household (or all members) into an Obsidian-ready Markdown vault with [[wikilinks]]."""
    out_dir = out_dir.resolve()
    for sub in ("People", "Brands", "Ingredients", "Enzymes"):
        (out_dir / sub).mkdir(parents=True, exist_ok=True)

    conn = relate.connect(str(db_path), read_only=True)
    try:
        people = [
            dict(r)
            for r in conn.execute(
                "MATCH (p:Person) "
                "WHERE $person = '' OR toLower(p.name) = toLower($person) "
                "RETURN p.name AS name, p.age AS age ORDER BY p.name",
                {"person": person},
            )
        ]

        written_brands: set[str] = set()
        written_ings: set[str] = set()
        written_enzymes: set[str] = set()
        index_lines = [
            "# MedClash Family Medicine Vault",
            "",
            f"> **Disclaimer:** {DISCLAIMER}",
            "",
            "Generated directly from `data/medclash.rl` with Obsidian `[[wikilinks]]`.",
            "",
            "## Household Members",
            "",
        ]

        with MedClashTools(db_path=db_path) as tools:
            for p in people:
                pname = str(p["name"])
                age = p.get("age")
                cab_rows = [
                    dict(r)
                    for r in conn.execute(
                        "MATCH (p:Person {name: $name})-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) "
                        "RETURN b.name AS brand, b.key AS brand_key, b.form AS form, "
                        "b.manufacturer AS manufacturer, t.dose AS dose, t.since AS since, "
                        "i.name AS ingredient, i.key AS ing_key, i.max_daily_mg AS max_daily_mg, c.mg AS mg "
                        "ORDER BY b.name, i.name",
                        {"name": pname},
                    )
                ]
                brand_keys = list(dict.fromkeys(r["brand_key"] for r in cab_rows))
                check = tools.check_cabinet(brand_keys, foods=[])
                clashes = check["clashes"]

                index_lines.append(
                    f"- [[{pname}]] (age {age or 'n/a'}) — {len(brand_keys)} medicine(s), "
                    f"{len(clashes)} active clash path(s)"
                )

                # Write Person note
                p_lines = [
                    "---",
                    "type: person",
                    f"name: {pname}",
                    f"age: {age or ''}",
                    f"medicines_count: {len(brand_keys)}",
                    f"clashes_count: {len(clashes)}",
                    "---",
                    "",
                    f"# {pname}",
                    "",
                    f"> **Disclaimer:** {DISCLAIMER}",
                    "",
                    "## Current Medicines",
                    "",
                ]
                seen_b: set[str] = set()
                for row in cab_rows:
                    bname = str(row["brand"])
                    if bname not in seen_b:
                        seen_b.add(bname)
                        p_lines.append(
                            f"- [[{bname}]] — {row.get('dose') or 'as directed'} "
                            f"(contains [[{row['ingredient']}]], {row.get('mg') or '?'} mg)"
                        )
                p_lines.extend(["", "## Detected Graph Clash Paths", ""])
                if clashes:
                    for c in clashes:
                        p_lines.append(
                            f"- **[{c.get('clash_type', 'clash').upper()}]** `{c.get('path_str', '')}`  "
                            f"*(Source: {c.get('source') or 'FDA/DailyMed'})*"
                        )
                else:
                    p_lines.append("- No clash found in our data.")

                (out_dir / "People" / f"{_safe_filename(pname)}.md").write_text(
                    "\n".join(p_lines) + "\n", encoding="utf-8"
                )

                # Write Brand & Ingredient notes
                for row in cab_rows:
                    bkey = str(row["brand_key"])
                    bname = str(row["brand"])
                    if bkey not in written_brands:
                        written_brands.add(bkey)
                        b_ings = [r for r in cab_rows if r["brand_key"] == bkey]
                        b_lines = [
                            "---",
                            "type: brand",
                            f"key: {bkey}",
                            f"manufacturer: {row.get('manufacturer') or ''}",
                            f"form: {row.get('form') or ''}",
                            "---",
                            "",
                            f"# {bname}",
                            "",
                            f"- **Taken by:** [[{pname}]]",
                            "- **Active ingredients:** "
                            + ", ".join(f"[[{x['ingredient']}]] ({x.get('mg') or '?'} mg)" for x in b_ings),
                            "",
                            f"> {DISCLAIMER}",
                        ]
                        (out_dir / "Brands" / f"{_safe_filename(bname)}.md").write_text(
                            "\n".join(b_lines) + "\n", encoding="utf-8"
                        )

                    ikey = str(row["ing_key"])
                    iname = str(row["ingredient"])
                    if ikey not in written_ings:
                        written_ings.add(ikey)
                        classes = [
                            r["dc"]
                            for r in conn.execute(
                                "MATCH (i:Ingredient {key: $k})-[:IN_CLASS]->(dc:DrugClass) RETURN dc.name AS dc",
                                {"k": ikey},
                            )
                        ]
                        enz_rows = [
                            dict(r)
                            for r in conn.execute(
                                "MATCH (i:Ingredient {key: $k})-[m:METABOLIZED_BY]->(e:Enzyme) "
                                "RETURN e.name AS enzyme, m.role AS role, m.source AS source",
                                {"k": ikey},
                            )
                        ]
                        space_rows = [
                            dict(r)
                            for r in conn.execute(
                                "MATCH (i:Ingredient {key: $k})-[s:SPACE_APART]->(t) "
                                "RETURN t.name AS target, s.hours AS hours, s.reason AS reason",
                                {"k": ikey},
                            )
                        ]
                        i_lines = [
                            "---",
                            "type: ingredient",
                            f"key: {ikey}",
                            f"max_daily_mg: {row.get('max_daily_mg') or ''}",
                            "---",
                            "",
                            f"# {iname}",
                            "",
                            f"- **Drug class(es):** {', '.join(classes) or 'n/a'}",
                            f"- **Max daily dose (adult):** {row.get('max_daily_mg') or 'not specified'} mg",
                        ]
                        if enz_rows:
                            i_lines.append(
                                "- **Metabolized by:** "
                                + ", ".join(f"[[{e['enzyme']}]] ({e.get('role') or 'major'})" for e in enz_rows)
                            )
                            for e in enz_rows:
                                ename = str(e["enzyme"])
                                if ename not in written_enzymes:
                                    written_enzymes.add(ename)
                                    (out_dir / "Enzymes" / f"{_safe_filename(ename)}.md").write_text(
                                        f"---\ntype: enzyme\nname: {ename}\n---\n\n# {ename}\n\n"
                                        f"Hepatic CYP450 enzyme node from `data/medclash.rl`.\n",
                                        encoding="utf-8",
                                    )
                        if space_rows:
                            i_lines.extend(["", "## Dose Spacing (`SPACE_APART`)", ""])
                            for s in space_rows:
                                i_lines.append(
                                    f"- Space at least **{s['hours']}h** from **{s['target']}**: {s['reason']}"
                                )
                        i_lines.extend(["", f"> {DISCLAIMER}"])
                        (out_dir / "Ingredients" / f"{_safe_filename(iname)}.md").write_text(
                            "\n".join(i_lines) + "\n", encoding="utf-8"
                        )

        (out_dir / "README.md").write_text("\n".join(index_lines) + "\n", encoding="utf-8")
    finally:
        conn.close()

    md_files = list(out_dir.rglob("*.md"))
    return {
        "mode": "curated_household_vault",
        "out_dir": str(out_dir),
        "people": len(people),
        "brands": len(written_brands),
        "ingredients": len(written_ings),
        "enzymes": len(written_enzymes),
        "markdown_files": len(md_files),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Export a MedClash household (or full .rl store) as an Obsidian Markdown vault with [[wikilinks]]."
    )
    parser.add_argument("--db", default=None, help="Path to .rl database (default: data/medclash.rl)")
    parser.add_argument("--person", default="", help="Export one person (e.g. Grandpa) or all if omitted.")
    parser.add_argument("--out", type=Path, required=True, help="Output vault directory.")
    parser.add_argument(
        "--native",
        action="store_true",
        help="Use Relate v1.6.0's native `relate clone --to-snapshot-format markdown` for the full graph.",
    )
    args = parser.parse_args(argv)

    db_path = resolve_db(args.db)
    if args.native:
        summary = export_native_markdown_vault(db_path, args.out)
    else:
        summary = export_household_vault(db_path, args.out, person=args.person)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
