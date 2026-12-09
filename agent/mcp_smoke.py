"""MCP smoke test: connect to Relate's built-in stdio MCP server, list tools, and run a query.

Usage:
    python agent/mcp_smoke.py [--db PATH] [--out PATH]

Saves the full transcript (tools discovered + query result) to `agent/mcp_smoke.out.txt`.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import shutil
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = REPO_ROOT / "data" / "medclash.rl"
FIXTURE_DB = Path(__file__).resolve().parent / "fixture" / "medclash.rl"
DEFAULT_OUT = Path(__file__).resolve().parent / "mcp_smoke.out.txt"


def find_relate_binary() -> str:
    """Locate the `relate` CLI binary on PATH or standard Windows install dir."""
    found = shutil.which("relate")
    if found:
        return found
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        win_path = Path(local_app_data) / "Programs" / "relate" / "relate.exe"
        if win_path.exists():
            return str(win_path)
    raise FileNotFoundError(
        "Could not find `relate` CLI binary. Install via `irm https://relatedb.ai/install.ps1 | iex`."
    )


def resolve_db(explicit_db: str | None) -> Path:
    """Use explicit --db, else data/medclash.rl, else agent/fixture/medclash.rl."""
    if explicit_db:
        p = Path(explicit_db).resolve()
        if not p.exists():
            raise FileNotFoundError(f"Database file not found: {p}")
        return p
    if DEFAULT_DB.exists():
        return DEFAULT_DB
    if FIXTURE_DB.exists():
        return FIXTURE_DB
    raise FileNotFoundError(
        f"Neither {DEFAULT_DB} nor {FIXTURE_DB} exists. Run `python data/build.py` first."
    )


async def run_smoke(db_path: Path, out_path: Path) -> str:
    """Spawn `relate serve --mcp stdio`, list tools, run a Cypher query, and record output."""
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
    try:
        display_db = "./" + db_path.resolve().relative_to(REPO_ROOT).as_posix()
    except ValueError:
        display_db = db_path.name
    display_args = [
        "serve",
        "--database",
        display_db,
        "--mcp",
        "stdio",
        "--read-only",
        "--safe",
    ]
    lines: list[str] = []
    lines.append("=== MedClash Relate MCP Smoke Test ===")
    lines.append(f"Command: relate {' '.join(display_args)}")
    lines.append(f"Database: {db_path.name} ({db_path.stat().st_size} bytes)")
    lines.append("")

    server_params = StdioServerParameters(command=relate_bin, args=args)

    async with stdio_client(server_params) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            init_res = await session.initialize()
            server_info = getattr(init_res, "server_info", None) or getattr(
                init_res, "serverInfo", None
            )
            lines.append(f"Connected to MCP server: {server_info}")
            lines.append("")

            tools_res = await session.list_tools()
            lines.append(f"Discovered {len(tools_res.tools)} MCP tool(s):")
            query_tool_name: str | None = None
            query_arg_key = "query"
            for tool in tools_res.tools:
                schema = getattr(tool, "input_schema", None) or getattr(
                    tool, "inputSchema", None
                ) or {}
                props = list(schema.get("properties", {}).keys())
                lines.append(f"  - {tool.name}: {tool.description or '(no description)'}")
                lines.append(f"    args: {props}")
                if query_tool_name is None and (
                    "cypher" in tool.name.lower() or "query" in tool.name.lower()
                ):
                    query_tool_name = tool.name
                    if "statement" in props:
                        query_arg_key = "statement"
                    elif "cypher" in props:
                        query_arg_key = "cypher"
                    elif "query" in props:
                        query_arg_key = "query"
            lines.append("")

            if query_tool_name is None:
                raise RuntimeError("No Cypher/query tool advertised by Relate MCP server.")

            cypher = (
                "MATCH (p:Person {name: 'Mom'})-[:TAKES]->(b1:Brand)-[c1:CONTAINS]->(i:Ingredient)"
                "<-[c2:CONTAINS]-(b2:Brand)<-[:TAKES]-(p) "
                "WHERE b1.key < b2.key "
                "RETURN p.name AS person, b1.name AS brand1, b2.name AS brand2, "
                "i.name AS ingredient, c1.mg + c2.mg AS total_mg, i.max_daily_mg AS max_daily_mg "
                "LIMIT 25"
            )
            lines.append(f"Calling MCP tool `{query_tool_name}` with duplicate-ingredient check for Mom:")
            lines.append(f"  Cypher: {cypher}")
            lines.append("")

            call_res = await session.call_tool(query_tool_name, {query_arg_key: cypher})
            if getattr(call_res, "is_error", False) or getattr(call_res, "isError", False):
                raise RuntimeError(f"MCP tool call returned error: {call_res.content}")
            lines.append("Result:")
            for block in call_res.content:
                text = getattr(block, "text", None)
                if text is not None:
                    try:
                        parsed = json.loads(text)
                        lines.append(json.dumps(parsed, indent=2))
                    except json.JSONDecodeError:
                        lines.append(text)
                else:
                    lines.append(str(block))

            lines.append("")
            lines.append("Status: PASS (Relate MCP stdio server listed tools and executed Cypher query)")

    output = "\n".join(lines) + "\n"
    out_path.write_text(output, encoding="utf-8")
    return output


def main() -> int:
    parser = argparse.ArgumentParser(description="Smoke-test Relate's built-in MCP server.")
    parser.add_argument("--db", default=None, help="Path to .rl database file")
    parser.add_argument("--out", default=str(DEFAULT_OUT), help="Output transcript path")
    args = parser.parse_args()

    db_path = resolve_db(args.db)
    out_path = Path(args.out)
    output = asyncio.run(run_smoke(db_path, out_path))
    print(output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
