#!/usr/bin/env bash
# One-command launch-readiness check. Usage: scripts/prelaunch_check.sh [--prelaunch] [--skip-tests] [--skip-web]
set -euo pipefail
cd "$(dirname "$0")/.."
PY="${PYTHON:-}"
if [ -z "$PY" ]; then
  if [ -x .venv/bin/python ]; then PY=.venv/bin/python
  elif [ -x .venv/Scripts/python.exe ]; then PY=.venv/Scripts/python.exe
  else PY=python3; fi
fi
exec "$PY" scripts/prelaunch_check.py "$@"
