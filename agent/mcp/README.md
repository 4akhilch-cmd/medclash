# MedClash Relate MCP Configurations

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.

Relate v1.6.0 ships a built-in MCP server (`relate serve --mcp stdio` or `--mcp 7475`) that turns the single-file `data/medclash.rl` knowledge + household graph into a live tool surface (`get_schema`, `read_cypher`) for any MCP-compatible host — with zero extra server code or API keys.

## Ready-to-Use Client Configs

| MCP Host | Config File | Where to Place It |
|---|---|---|
| **Google Antigravity** | [antigravity.mcp.json](antigravity.mcp.json) | Workspace `.antigravity/mcp.json` or Antigravity MCP settings |
| **VS Code** | [vscode.mcp.json](vscode.mcp.json) | `.vscode/mcp.json` in the repo root (uses `${workspaceFolder}`) |
| **Cursor** | [cursor.mcp.json](cursor.mcp.json) | `.cursor/mcp.json` in the repo root (uses `${workspaceFolder}`) |

Any other MCP client can run the same `relate serve --database ./data/medclash.rl --mcp stdio --read-only --safe` command directly.

## Flags Explained

- `--database ./data/medclash.rl`: opens the single-file Relate store (921 nodes, 1,245 relationships, 6 indexes).
- `--mcp stdio`: newline-delimited JSON-RPC over stdin/stdout (no auth setup needed). For Streamable HTTP instead, pass `--mcp 7475`.
- `--read-only`: opens the `.rl` file without taking a writer lease, so multiple MCP hosts or CLI commands can inspect concurrently. Remove `--read-only` if you want the MCP host to record new `(:Person)-[:TAKES]->(:Brand)` edges.
- `--safe`: refuses unbounded scans without `LIMIT` or reducing aggregates and blocks unlabeled node creation.

## Live Verified Transcript

Run the live scripted MCP session against `data/medclash.rl`:

```bash
python agent/mcp/run_transcript.py
```

This spawns `relate serve --database data/medclash.rl --mcp stdio --read-only --safe`, answers `"Can Grandpa take Brufen for knee pain?"` using **only** `get_schema` and `read_cypher`, and writes the verbatim tool calls, timings, query plans, and grounded caregiver response to [TRANSCRIPT.md](TRANSCRIPT.md).
