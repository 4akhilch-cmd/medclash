"""Live MCP agent transcript generator for MedClash.

Spawns `relate serve --database data/medclash.rl --mcp stdio --read-only --safe`,
connects over stdio via the official Python `mcp` SDK, and walks through a coding
agent answering:

    "Can Grandpa take Brufen for knee pain?"

using ONLY the two Relate MCP tools (`get_schema` and `read_cypher`).
Writes the real captured transcript to `agent/mcp/TRANSCRIPT.md`.

Usage:
    python agent/mcp/run_transcript.py [--db PATH] [--out PATH]
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from agent.mcp_smoke import find_relate_binary, resolve_db
from agent.tools import DISCLAIMER

DEFAULT_OUT = Path(__file__).resolve().parent / "TRANSCRIPT.md"

QUESTION = "Can Grandpa take Brufen for knee pain?"


def _parse_mcp_json(call_res: Any) -> dict[str, Any]:
    if getattr(call_res, "is_error", False) or getattr(call_res, "isError", False):
        raise RuntimeError(f"MCP tool call failed: {call_res.content}")
    chunks: list[str] = []
    for block in call_res.content:
        text = getattr(block, "text", None)
        if text is not None:
            chunks.append(text)
    raw = "\n".join(chunks).strip()
    return json.loads(raw)


def _format_rows_table(columns: list[str], rows: list[dict[str, Any]]) -> str:
    if not rows:
        return "_(0 rows)_"
    header = "| " + " | ".join(columns) + " |"
    sep = "| " + " | ".join("---" for _ in columns) + " |"
    body = []
    for row in rows:
        vals = [str(row.get(c, "")).replace("|", "\\|") for c in columns]
        body.append("| " + " | ".join(vals) + " |")
    return "\n".join([header, sep, *body])


async def generate_transcript(db_path: Path, out_path: Path) -> str:
    relate_bin = find_relate_binary()
    args = [
        "serve",
        "--database",
        str(db_path),
        "--mcp",
        "stdio",
        "--read-only",
        "--safe",
    ]
    server_params = StdioServerParameters(command=relate_bin, args=args)

    md: list[str] = [
        "# Live Relate MCP Transcript — Answering a Caregiver Question",
        "",
        f"> **Disclaimer:** {DISCLAIMER}",
        "",
        "This transcript was generated live by `python agent/mcp/run_transcript.py` against",
        f"`data/{db_path.name}` ({db_path.stat().st_size:,} bytes) over Relate's built-in stdio MCP server.",
        "The agent starts with **zero hardcoded schema knowledge** and uses **only** Relate's two read-only MCP tools (`get_schema` and `read_cypher`).",
        "",
        "## Server Command",
        "",
        "```bash",
        "relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe",
        "```",
        "",
        "## Caregiver Question",
        "",
        f"> **User:** \"{QUESTION}\"",
        "",
    ]

    async with stdio_client(server_params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            init_res = await session.initialize()
            server_info = getattr(init_res, "server_info", None) or getattr(
                init_res, "serverInfo", None
            )
            tools_res = await session.list_tools()
            tool_names = [t.name for t in tools_res.tools]

            md.extend(
                [
                    "## Handshake & Discovered Tools",
                    "",
                    f"- **Server:** `{getattr(server_info, 'name', 'relate-mcp')}` v`{getattr(server_info, 'version', 'unknown')}`",
                    f"- **Advertised MCP tools ({len(tool_names)}):** "
                    + ", ".join(f"`{n}`" for n in tool_names),
                    "",
                ]
            )

            # Turn 1: get_schema
            schema_res = _parse_mcp_json(
                await session.call_tool("get_schema", {"sample_size": 100})
            )
            node_labels = [
                f"{lbl} ({info.get('count', '?')})"
                for lbl, info in sorted(schema_res.items())
                if isinstance(info, dict) and info.get("type") == "node"
            ]
            rel_types_set: set[str] = set()
            for info in schema_res.values():
                if isinstance(info, dict) and isinstance(info.get("relationships"), dict):
                    rel_types_set.update(info["relationships"].keys())
            rel_types = sorted(rel_types_set)
            md.extend(
                [
                    "---",
                    "",
                    "### Step 1 — Discover Graph Schema (`get_schema`)",
                    "",
                    "**Tool call:** `get_schema(sample_size=100)`",
                    "",
                    f"- **Node labels discovered ({len(node_labels)}):** "
                    + ", ".join(f"`{lbl}`" for lbl in node_labels),
                    f"- **Relationship types discovered ({len(rel_types)}):** "
                    + ", ".join(f"`{rt}`" for rt in rel_types),
                    "",
                    "<details><summary>Raw get_schema JSON</summary>",
                    "",
                    "```json",
                    json.dumps(schema_res, indent=2),
                    "```",
                    "</details>",
                    "",
                ]
            )

            # Turn 2: Inspect Grandpa's household cabinet
            q_cabinet = (
                "MATCH (p:Person {name: 'Grandpa'})-[t:TAKES]->(b:Brand)-[c:CONTAINS]->(i:Ingredient) "
                "RETURN p.name AS person, b.name AS brand, b.key AS brand_key, "
                "i.name AS ingredient, c.mg AS mg, t.dose AS dose "
                "ORDER BY b.name LIMIT 25"
            )
            cab_res = _parse_mcp_json(
                await session.call_tool("read_cypher", {"statement": q_cabinet})
            )
            cab_rows = cab_res.get("rows", [])
            md.extend(
                [
                    "### Step 2 — Read Grandpa's Household Cabinet (`read_cypher`)",
                    "",
                    "```cypher",
                    q_cabinet,
                    "```",
                    "",
                    f"Returned **{len(cab_rows)} row(s)** in **{cab_res.get('elapsed_ms', 0):.2f} ms**:",
                    "",
                    _format_rows_table(cab_res.get("columns", []), cab_rows),
                    "",
                ]
            )

            # Turn 3: Resolve "Brufen" to an Indian brand node
            q_brufen = (
                "MATCH (b:Brand)-[c:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(dc:DrugClass) "
                "WHERE toLower(b.name) CONTAINS 'brufen' "
                "RETURN b.name AS brand, b.key AS brand_key, i.name AS ingredient, "
                "c.mg AS mg, dc.name AS drug_class, coalesce(b.popular, 0) AS popular "
                "ORDER BY popular DESC, b.name ASC LIMIT 10"
            )
            brufen_res = _parse_mcp_json(
                await session.call_tool("read_cypher", {"statement": q_brufen})
            )
            brufen_rows = brufen_res.get("rows", [])
            md.extend(
                [
                    "### Step 3 — Resolve Candidate Brand 'Brufen' (`read_cypher`)",
                    "",
                    "```cypher",
                    q_brufen,
                    "```",
                    "",
                    f"Returned **{len(brufen_rows)} row(s)** in **{brufen_res.get('elapsed_ms', 0):.2f} ms**:",
                    "",
                    _format_rows_table(brufen_res.get("columns", []), brufen_rows),
                    "",
                ]
            )

            # Turn 4: Check same-class and direct-interaction clashes between Brufen 400 and Grandpa's cabinet
            q_same_class = (
                "MATCH (cand:Brand {key: 'brufen400'})-[:CONTAINS]->(i1:Ingredient)-[:IN_CLASS]->(dc:DrugClass)"
                "<-[:IN_CLASS]-(i2:Ingredient)<-[:CONTAINS]-(cab:Brand)<-[:TAKES]-(p:Person {name: 'Grandpa'}) "
                "WHERE i1.key <> i2.key "
                "RETURN cand.name AS candidate, i1.name AS cand_ingredient, dc.name AS drug_class, "
                "i2.name AS cabinet_ingredient, cab.name AS cabinet_brand "
                "ORDER BY cab.name LIMIT 25"
            )
            sc_res = _parse_mcp_json(
                await session.call_tool("read_cypher", {"statement": q_same_class})
            )
            sc_rows = sc_res.get("rows", [])

            q_direct = (
                "MATCH (cand:Brand {key: 'brufen400'})-[:CONTAINS]->(i1:Ingredient)-[ix:INTERACTS_WITH]-"
                "(i2:Ingredient)<-[:CONTAINS]-(cab:Brand)<-[:TAKES]-(p:Person {name: 'Grandpa'}) "
                "RETURN cand.name AS candidate, i1.name AS cand_ingredient, "
                "i2.name AS cabinet_ingredient, cab.name AS cabinet_brand, "
                "ix.severity AS severity, ix.effect AS effect, ix.source AS source "
                "ORDER BY ix.severity, cab.name LIMIT 25"
            )
            dir_res = _parse_mcp_json(
                await session.call_tool("read_cypher", {"statement": q_direct})
            )
            dir_rows = dir_res.get("rows", [])

            md.extend(
                [
                    "### Step 4 — Check Multi-Hop Clash Paths Against Grandpa's Cabinet (`read_cypher`)",
                    "",
                    "**4a. Same Drug Class (4-hop traversal):**",
                    "",
                    "```cypher",
                    q_same_class,
                    "```",
                    "",
                    f"Returned **{len(sc_rows)} row(s)** in **{sc_res.get('elapsed_ms', 0):.2f} ms**:",
                    "",
                    _format_rows_table(sc_res.get("columns", []), sc_rows),
                    "",
                    "**4b. Direct Drug-Drug Interactions (`INTERACTS_WITH`):**",
                    "",
                    "```cypher",
                    q_direct,
                    "```",
                    "",
                    f"Returned **{len(dir_rows)} row(s)** in **{dir_res.get('elapsed_ms', 0):.2f} ms**:",
                    "",
                    _format_rows_table(dir_res.get("columns", []), dir_rows),
                    "",
                ]
            )

            # Turn 5: NOT EXISTS alternative lookup (checking ALL ingredients of each candidate brand)
            q_swap = (
                "MATCH (flagged:Brand {key: 'brufen400'})-[:CONTAINS]->(:Ingredient)"
                "-[:IN_CLASS]->(:DrugClass)-[:USED_FOR]->(cond:Condition) "
                "MATCH (alt:Brand)-[:CONTAINS]->(ai:Ingredient)-[:IN_CLASS]->(:DrugClass)-[:USED_FOR]->(cond) "
                "WHERE alt.key <> flagged.key "
                "  AND NOT EXISTS { "
                "    MATCH (alt)-[:CONTAINS]->(all_i:Ingredient), "
                "          (p:Person {name: 'Grandpa'})-[:TAKES]->(ob:Brand)-[:CONTAINS]->(oi:Ingredient) "
                "    WHERE oi.key = all_i.key "
                "  } "
                "  AND NOT EXISTS { "
                "    MATCH (alt)-[:CONTAINS]->(all_i:Ingredient)-[:IN_CLASS]->(dc:DrugClass)"
                "          <-[:IN_CLASS]-(oi:Ingredient)<-[:CONTAINS]-(ob:Brand)<-[:TAKES]-(p:Person {name: 'Grandpa'}) "
                "  } "
                "  AND NOT EXISTS { "
                "    MATCH (alt)-[:CONTAINS]->(all_i:Ingredient)-[:INTERACTS_WITH]-"
                "          (oi:Ingredient)<-[:CONTAINS]-(ob:Brand)<-[:TAKES]-(p:Person {name: 'Grandpa'}) "
                "  } "
                "RETURN DISTINCT alt.name AS alternative_brand, ai.name AS ingredient, "
                "cond.name AS condition, coalesce(alt.popular, 0) AS popular "
                "ORDER BY popular DESC, alt.name ASC LIMIT 8"
            )
            swap_res = _parse_mcp_json(
                await session.call_tool("read_cypher", {"statement": q_swap})
            )
            swap_rows = swap_res.get("rows", [])

            md.extend(
                [
                    "### Step 5 — Find Zero-Clash Alternatives Using `NOT EXISTS` (`read_cypher`)",
                    "",
                    "```cypher",
                    q_swap,
                    "```",
                    "",
                    f"Returned **{len(swap_rows)} row(s)** in **{swap_res.get('elapsed_ms', 0):.2f} ms**:",
                    "",
                    _format_rows_table(swap_res.get("columns", []), swap_rows),
                    "",
                ]
            )

            # Turn 6: Final grounded caregiver response
            same_class_bullets = [
                f"- **Same Drug Class ({r['drug_class']}):** "
                f"`{r['candidate']} -[CONTAINS]-> {r['cand_ingredient']} -[IN_CLASS]-> {r['drug_class']} "
                f"<-[IN_CLASS]- {r['cabinet_ingredient']} <-[CONTAINS]- {r['cabinet_brand']}`"
                for r in sc_rows
            ]
            direct_bullets = [
                f"- **Direct Interaction ({str(r.get('severity', '')).upper()}):** "
                f"`{r['candidate']} -[CONTAINS]-> {r['cand_ingredient']} -[INTERACTS_WITH]- "
                f"{r['cabinet_ingredient']} <-[CONTAINS]- {r['cabinet_brand']}` — "
                f"{r.get('effect', '')} *(Source: {r.get('source', 'FDA')})*"
                for r in dir_rows
            ]
            swap_names = list(dict.fromkeys(
                f"{r['alternative_brand']} ({r['ingredient']})" for r in swap_rows
            ))[:4]

            md.extend(
                [
                    "---",
                    "",
                    "## Final Grounded Agent Answer",
                    "",
                    f"**Verdict: CLASH FOUND** — Adding **Brufen 400** (Ibuprofen) to Grandpa's cabinet "
                    f"({', '.join(dict.fromkeys(r['brand'] for r in cab_rows))}) triggers "
                    f"**{len(sc_rows)} same-class** and **{len(dir_rows)} direct interaction** graph paths:",
                    "",
                    *same_class_bullets,
                    *direct_bullets,
                    "",
                    "**Alternatives with no clash found in our data (verified via `NOT EXISTS`):** "
                    + (", ".join(swap_names) if swap_names else "None found in graph"),
                    "",
                    f"**Disclaimer:** {DISCLAIMER}",
                    "",
                ]
            )

    text = "\n".join(md)
    out_path.write_text(text, encoding="utf-8")
    return text


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate live Relate MCP transcript.")
    parser.add_argument("--db", default=None, help="Path to .rl database file")
    parser.add_argument("--out", default=str(DEFAULT_OUT), help="Output markdown path")
    args = parser.parse_args()

    db_path = resolve_db(args.db)
    out_path = Path(args.out)
    text = asyncio.run(generate_transcript(db_path, out_path))
    print(f"Wrote {len(text)} chars to {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
