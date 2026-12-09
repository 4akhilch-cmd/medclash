# MedClash Caregiver Agent & Relate MCP

MedClash exposes its single-file Relate graph (`data/medclash.rl`) both to any **MCP-compatible AI client** via Relate's built-in stdio/HTTP MCP server and to a standalone Python caregiver assistant (`agent/ask.py`) that runs **only the named Cypher queries** in `queries/` and proves every claim with an exact graph path.

## 1. Relate MCP Server Setup (`agent/mcp.json`)

Install the Relate CLI (`v1.6.0+`):

```powershell
# Windows (PowerShell)
irm https://relatedb.ai/install.ps1 | iex
```

```bash
# macOS / Linux
curl -fsSL https://relatedb.ai/install.sh | sh
```

Add `agent/mcp.json` to your MCP client configuration:

```json
{
  "mcpServers": {
    "medclash-relate": {
      "command": "relate",
      "args": [
        "serve",
        "--database",
        "./data/medclash.rl",
        "--mcp",
        "stdio",
        "--read-only",
        "--safe"
      ]
    }
  }
}
```

- `--read-only` opens `medclash.rl` without taking a writer lease (safe for concurrent inspection). Remove `--read-only` to allow MCP clients to record `(:Person)-[:TAKES]->(:Brand)` edges.
- `--safe` enforces bounded reads (`LIMIT`) and blocks dangerous statement shapes.
- Need HTTP instead of stdio? Run `relate serve --database ./data/medclash.rl --mcp 7475 --read-only --safe`.

### Verify MCP connectivity (smoke test)

```bash
python agent/mcp_smoke.py
```

This connects as an MCP client over stdio, discovers Relate's tools (`read_cypher`, `get_schema`), runs a multi-hop household check on Mom's cabinet, and saves the transcript to `agent/mcp_smoke.out.txt`.

## 2. Caregiver Assistant (`agent/ask.py`)

Runs **offline by default** (zero API keys, zero network calls). Every verdict quotes the exact Relate graph path, cites the edge `source`, suggests a `NOT EXISTS`-verified swap when a clash is found, and includes the medical disclaimer.

```bash
# Ask about adding a medicine for a household member (offline default)
python agent/ask.py "Can Grandpa take Brufen for knee pain?"

# Check food + medicine interactions
python agent/ask.py "Can Dad have grapefruit juice with Atorva 10?"

# Record a new medicine in the household graph (transactional TAKES edge) + immediate re-check
python agent/ask.py "Mom started Crocin Cold & Flu"

# Optional: use free-tier Gemini for natural-language phrasing over the same named query tools
GEMINI_API_KEY=... python agent/ask.py --gemini "Can Grandpa take Brufen for knee pain?"
```

> **Disclaimer:** Information only, not medical advice. Check with your doctor or pharmacist.
