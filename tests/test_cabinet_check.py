"""The full-shelf numbers shown in the app must match what the saved runs score."""

from __future__ import annotations

import importlib.util
import re
import sys
from pathlib import Path
from types import ModuleType

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
SHOWN = REPO_ROOT / "web" / "src" / "components" / "ShelfTest.tsx"


def load_cabinet_check() -> ModuleType:
    """Load eval/cabinet_check.py by path: eval/ is a folder of scripts, not a package."""
    spec = importlib.util.spec_from_file_location("cabinet_check", REPO_ROOT / "eval" / "cabinet_check.py")
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


cabinet_check = load_cabinet_check()


def test_app_shows_the_scored_numbers(capsys: pytest.CaptureFixture[str]) -> None:
    cabinet_check.main()
    out = capsys.readouterr().out
    scored: dict[str, list[int]] = {}
    for label, found in re.findall(r"^(Graph alone|AI alone|AI \+ graph).*?: (\d+) of 39", out, re.M):
        scored.setdefault(label, []).append(int(found))
    shown = {tone: (int(low), int(high)) for tone, low, high in re.findall(r"tone: '(\w+)', icon: \w+, low: (\d+), high: (\d+)", SHOWN.read_text(encoding="utf-8"))}
    assert shown == {tone: (min(scored[label]), max(scored[label])) for tone, label in (("llm", "AI alone"), ("graph", "Graph alone"), ("both", "AI + graph"))}


def test_no_major_clash_is_left_out_by_both(capsys: pytest.CaptureFixture[str]) -> None:
    cabinet_check.main()
    parts = re.split(r"^(?=AI|Graph)", capsys.readouterr().out, flags=re.M)
    assert all("(major)" not in part for part in parts if part.startswith("AI + graph"))
