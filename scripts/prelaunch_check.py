#!/usr/bin/env python3
"""MedClash prelaunch check: one command, fails loudly.

    python scripts/prelaunch_check.py                 # everything
    python scripts/prelaunch_check.py --prelaunch     # LIVE_URL / VIDEO_URL placeholders only warn
    python scripts/prelaunch_check.py --skip-tests    # static checks only (fast)
    python scripts/prelaunch_check.py --skip-web      # skip vitest + web build

Checks (exit code 1 if any FAIL):
  1. tests: pytest tests, pytest agent/tests, web vitest
  2. benchmark is 40/40 (run into a temp file; eval/RESULTS.md is not touched)
  3. no literal LIVE_URL / VIDEO_URL left in docs (warn-only with --prelaunch)
  4. every number in README / JUDGES / docs/DEVPOST matches data/export stats.json,
     the eval outputs and the real test counts
  5. no affirmative "safe"/"safer" (or Hindi/Telugu equivalents) for a medicine in
     user-facing text (docs, web strings, agent output)
  6. relative links and images in README / JUDGES / docs/*.md resolve
  7. zero-key gate: with no API keys in the environment, the CLI household (US + India),
     agent/ask.py on one question and the web build all run without a traceback

Information only, not medical advice.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOC_FILES = [ROOT / "README.md", ROOT / "JUDGES.md", *sorted((ROOT / "docs").glob("*.md"))]
NUMBER_DOCS = [ROOT / "README.md", ROOT / "JUDGES.md", ROOT / "docs" / "DEVPOST.md"]
KEY_VARS = (
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENAI_API_KEY", "OPENAI_API_KEY",
    "NEO4J_PASSWORD", "NEO4J_URI",
)

FAILS: list[str] = []
WARNS: list[str] = []


def fail(msg: str) -> None:
    FAILS.append(msg)
    print(f"  FAIL  {msg}")


def warn(msg: str) -> None:
    WARNS.append(msg)
    print(f"  WARN  {msg}")


def ok(msg: str) -> None:
    print(f"  ok    {msg}")


def rel(p: Path) -> str:
    try:
        return p.relative_to(ROOT).as_posix()
    except ValueError:
        return str(p)


# vitest colours its summary even when piped, which breaks the count regexes
ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")


def run(cmd: list[str], cwd: Path = ROOT, env: dict | None = None, timeout: int = 1800):
    exe = shutil.which(cmd[0]) or cmd[0]
    try:
        r = subprocess.run([exe, *cmd[1:]], cwd=cwd, env=env, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=timeout)
        return r.returncode, ANSI_RE.sub("", (r.stdout or "") + (r.stderr or ""))
    except subprocess.TimeoutExpired as e:
        return 124, f"timeout after {timeout}s: {e}"
    except FileNotFoundError as e:
        return 127, f"command not found: {e}"


def num(s: str) -> int:
    return int(s.replace(",", ""))


def section(title: str) -> None:
    print(f"\n== {title}")


# ---------------------------------------------------------------- 1. tests
def check_tests(skip_web: bool) -> dict:
    section("1. tests")
    counts: dict[str, int] = {}
    py = sys.executable
    for key, args in (("root", ["tests"]), ("agent", ["agent/tests"])):
        code, out = run([py, "-m", "pytest", *args, "-q", "-p", "no:cacheprovider"])
        m = re.search(r"(\d+) passed", out)
        if code != 0 or not m:
            fail(f"pytest {args[0]} failed (exit {code}):\n" + "\n".join(out.strip().splitlines()[-12:]))
        else:
            counts[key] = int(m.group(1))
            ok(f"pytest {args[0]}: {counts[key]} passed")
    if skip_web:
        warn("web vitest skipped (--skip-web)")
        return counts
    code, out = run(["npx", "vitest", "run"], cwd=ROOT / "web")
    mt = re.search(r"Tests\s+(?:\d+ failed \| )?(\d+) passed", out)
    mf = re.search(r"Test Files\s+(?:\d+ failed \| )?(\d+) passed", out)
    if code != 0 or not mt:
        fail(f"web vitest failed (exit {code}):\n" + "\n".join(out.strip().splitlines()[-15:]))
    else:
        counts["web"] = int(mt.group(1))
        counts["web_files"] = int(mf.group(1)) if mf else -1
        ok(f"web vitest: {counts['web']} passed in {counts['web_files']} files")
    return counts


# ------------------------------------------------------------ 2. benchmark
def check_benchmark() -> tuple[int, int] | None:
    section("2. benchmark")
    with tempfile.TemporaryDirectory() as td:
        out = Path(td) / "RESULTS.md"
        code, text = run([sys.executable, "eval/benchmark.py", "--out", str(out)])
    m = re.search(r"MAIN (\d+)/(\d+)", text)
    if code != 0 or not m:
        fail(f"benchmark did not run (exit {code}): {text.strip()[-400:]}")
        return None
    got, total = int(m.group(1)), int(m.group(2))
    if (got, total) != (40, 40):
        fail(f"benchmark is {got}/{total}, expected 40/40")
    else:
        ok("benchmark MAIN 40/40")
    return got, total


# ---------------------------------------------------------- 3. placeholders
def check_placeholders(prelaunch: bool) -> None:
    section("3. placeholders (LIVE_URL / VIDEO_URL)")
    hits = []
    for f in DOC_FILES:
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            for tok in ("LIVE_URL", "VIDEO_URL"):
                if tok in line:
                    hits.append(f"{rel(f)}:{i}: {tok}")
    if not hits:
        ok("no LIVE_URL / VIDEO_URL left")
    for h in hits:
        (warn if prelaunch else fail)(f"placeholder left: {h}" + ("" if not prelaunch else " (--prelaunch: warn only)"))


# --------------------------------------------------------------- 4. numbers
def load_stats() -> dict[str, dict]:
    stats = {}
    for c, p in (("in", ROOT / "data/export/stats.json"),
                 ("in-pack", ROOT / "data/export/packs/in/stats.json"),
                 ("us", ROOT / "data/export/packs/us/stats.json")):
        stats[c] = json.loads(p.read_text(encoding="utf-8"))
    if stats["in"]["nodes"] != stats["in-pack"]["nodes"] or stats["in"]["relationships"] != stats["in-pack"]["relationships"]:
        fail("data/export/stats.json differs from data/export/packs/in/stats.json (stale export)")
    return stats


def check_numbers(stats: dict, tests: dict, bench: tuple[int, int] | None) -> None:
    section("4. doc numbers vs stats.json / eval / test counts")
    ind, us = stats["in"], stats["us"]
    nodes = {ind["nodes"], us["nodes"]}
    rels = {ind["relationships"], us["relationships"]}
    pairs = {(ind["nodes"], ind["relationships"]), (us["nodes"], us["relationships"])}
    label_sets = {
        "brands": {ind["labels"]["Brand"], us["labels"]["Brand"]},
        "ingredients": {ind["labels"]["Ingredient"], us["labels"]["Ingredient"]},
        "enzymes": {ind["labels"]["Enzyme"], us["labels"]["Enzyme"]},
        "foods": {ind["labels"]["Food"], us["labels"]["Food"]},
        "drug classes": {ind["labels"]["DrugClass"], us["labels"]["DrugClass"]},
        "conditions": {ind["labels"]["Condition"], us["labels"]["Condition"]},
    }
    n_bad = 0
    n_checked = 0

    def bad(f: Path, i: int, what: str) -> None:
        nonlocal n_bad
        n_bad += 1
        fail(f"{rel(f)}:{i}: {what}")

    for f in NUMBER_DOCS:
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            text = line.replace("**", "").replace("`", "")
            for m in re.finditer(r"(\d[\d,]*)\s*/\s*(\d[\d,]*)(?=[^\d/]|$)", text):
                a, b = num(m.group(1)), num(m.group(2))
                if a in nodes:  # "1,233 / 1,833" nodes / relationships pair
                    n_checked += 1
                    if (a, b) not in pairs:
                        bad(f, i, f"node/relationship pair {m.group(0)} does not match stats.json {sorted(pairs)}")
            for m in re.finditer(r"(\d[\d,]*)\s+(nodes|relationships)\b", text):
                n_checked += 1
                v, kind = num(m.group(1)), m.group(2)
                if v not in (nodes if kind == "nodes" else rels):
                    bad(f, i, f"{m.group(0)!r} not in stats.json ({sorted(nodes if kind == 'nodes' else rels)})")
            for m in re.finditer(r"(\d[\d,]*)\s+(?:Indian\s+|US\s+|total\s+)?(brands|ingredients|enzymes|foods|drug classes|conditions)\b", text):
                v, kind = num(m.group(1)), m.group(2)
                # small numbers describe demo cabinets ("3 brands"), only audit data-sized claims
                if kind == "brands" and v < 100:
                    continue
                n_checked += 1
                if v not in label_sets[kind]:
                    bad(f, i, f"{m.group(0)!r} not in stats.json ({sorted(label_sets[kind])})")
            for m in re.finditer(r"\bof\s+(\d[\d,]*)\s+Indian brands", text):
                n_checked += 1
                if num(m.group(1)) != ind["labels"]["Brand"]:
                    bad(f, i, f"{m.group(0)!r} != India brand count {ind['labels']['Brand']}")
            # test counts
            for m in re.finditer(r"(\d+)\s+tests?\s+in\s+(\d+)\s+files", text):
                n_checked += 1
                if "web" in tests and (int(m.group(1)), int(m.group(2))) != (tests["web"], tests["web_files"]):
                    bad(f, i, f"{m.group(0)!r} != vitest {tests['web']} tests / {tests['web_files']} files")
            for m in re.finditer(r"(\d+)\s+(?:Vitest|web)\s+tests?", text):
                n_checked += 1
                if "web" in tests and int(m.group(1)) != tests["web"]:
                    bad(f, i, f"{m.group(0)!r} != vitest {tests['web']}")
            for m in re.finditer(r"\bpytest\s+tests\b[^#\n]*#\s*(\d+)\s+tests", text):
                n_checked += 1
                if "root" in tests and int(m.group(1)) != tests["root"]:
                    bad(f, i, f"{m.group(0)!r} != pytest tests {tests['root']}")
            for m in re.finditer(r"\bpytest\s+agent/tests\b[^#\n]*#\s*(\d+)\s+tests", text):
                n_checked += 1
                if "agent" in tests and int(m.group(1)) != tests["agent"]:
                    bad(f, i, f"{m.group(0)!r} != pytest agent/tests {tests['agent']}")
            for m in re.finditer(r"(\d+)\s*\+\s*(\d+)\s*\)?\s*(?:Python|tests)|(\d+)\s*\+\s*(\d+)\s+Python", text):
                a = int(m.group(1) or m.group(3))
                b = int(m.group(2) or m.group(4))
                n_checked += 1
                if "root" in tests and "agent" in tests and (a, b) != (tests["root"], tests["agent"]):
                    bad(f, i, f"{m.group(0)!r} != pytest {tests['root']} + {tests['agent']}")
            for m in re.finditer(r"(\d+)\s+Python\s+tests", text):
                n_checked += 1
                if "root" in tests and "agent" in tests and int(m.group(1)) != tests["root"] + tests["agent"]:
                    bad(f, i, f"{m.group(0)!r} != {tests['root'] + tests['agent']}")
    check_eval_claims(NUMBER_DOCS, bad, bench)
    if n_bad == 0:
        ok(f"{n_checked} number claims match stats.json / test counts / eval")


def check_eval_claims(docs: list[Path], bad, bench) -> None:
    """Pin the headline eval numbers in docs to what eval/*.md and the benchmark say."""
    res = (ROOT / "eval/RESULTS.md").read_text(encoding="utf-8")
    h2 = (ROOT / "eval/HELDOUT-V2.md").read_text(encoding="utf-8")
    m = re.search(r"Overall Pass Rate\*\*\s*\|\s*(\d+)/(\d+)[^|]*\|\s*\*\*(\d+)/(\d+)", res)
    flat = (m.group(1), m.group(2)) if m else None
    main = (m.group(3), m.group(4)) if m else None
    if bench and main and (int(main[0]), int(main[1])) != bench:
        fail(f"eval/RESULTS.md says {main[0]}/{main[1]} but the benchmark run gave {bench[0]}/{bench[1]} (stale RESULTS.md)")
    # blind held-out v2 headline: look for "NN/40" next to the current score in HELDOUT-V2.md
    cur = re.search(r"(?:Current|Final|Latest|Now)[^\n]*?(\d+)/40", h2, re.I)
    v2 = cur.group(1) if cur else None
    for f in docs:
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            t = line.replace("**", "").replace("`", "")
            for mm in re.finditer(r"(\d+)/40\s+vs\s+(\d+)/40", t):
                if main and flat and (mm.group(1), mm.group(2)) != (main[0], flat[0]):
                    bad(f, i, f"{mm.group(0)!r} != RESULTS.md {main[0]}/{main[1]} vs {flat[0]}/{flat[1]}")
            for mm in re.finditer(r"(?:held-out v2|Blind held-out v2)[^0-9\n]*(\d+)/40", t, re.I):
                if v2 and mm.group(1) != v2:
                    bad(f, i, f"{mm.group(0)!r} != HELDOUT-V2.md current score {v2}/40")
    if v2 is None:
        # fall back: the score printed in docs must at least appear in HELDOUT-V2.md
        scores = set()
        for f in docs:
            for line in f.read_text(encoding="utf-8").splitlines():
                t = line.replace("**", "").replace("`", "")
                for mm in re.finditer(r"(?:held-out v2|Blind held-out v2)[^0-9\n]*(\d+)/40", t, re.I):
                    scores.add(mm.group(1))
        for s in scores:
            if f"{s}/40" not in h2:
                fail(f"docs claim held-out v2 {s}/40 but eval/HELDOUT-V2.md does not contain it")


# ------------------------------------------------------------------ 5. safe
SAFE_RE = re.compile(r"\bsafe(?:r|ly|st)?\b|सुरक्षित|సురక్షిత", re.I)
# ways "safe" legitimately appears: a CLI flag, an identifier, the guardrail itself
SAFE_ALLOW = [
    re.compile(r"--safe\b"),
    re.compile(r"safe[_-]?(?:swap|use)", re.I),
    re.compile(r"\bnever\b[^.\n]*\bsafe", re.I),
    re.compile(r"\bnot\b[^.\n]*\"safe\"|\bno\b[^.\n]*\"safe\"", re.I),
    re.compile(r"\bsafe\b[^.\n]*\b(?:forbidden|banned|guardrail|never)", re.I),
    re.compile(r"forbidden word", re.I),
    re.compile(r"\(\"safe\"\)|'safe'|\"safe\"", re.I),   # quoted mention (the rule itself)
    re.compile(r"fda\.gov/drugs/safe-use", re.I),          # FDA page URL
    re.compile(r"\bsafe use\b", re.I),                      # FDA program name
    re.compile(r"Safer swaps?\]|!\[Safer swaps", re.I),     # image alt text of a screenshot
]
# agent/wording.py contains the word on purpose: it is the filter that rewrites it
SAFE_WHITELIST_FILES = {"agent/wording.py"}
SAFE_TARGETS = ["web/src/i18n.ts", "web/index.html", "agent/ask.py", "data/medclash/cli.py",
                "data/medclash/render.py", "data/medclash/__main__.py"]


def check_safe() -> None:
    section("5. the word 'safe' in user-facing text")
    files = list(DOC_FILES)
    files += [ROOT / p for p in SAFE_TARGETS if (ROOT / p).exists()]
    files += sorted((ROOT / "web/src").glob("*.tsx"))
    bad = 0
    for f in files:
        if rel(f) in SAFE_WHITELIST_FILES:
            continue
        if f.name == "i18n.ts":
            lines = f.read_text(encoding="utf-8").splitlines()
        else:
            lines = f.read_text(encoding="utf-8", errors="replace").splitlines()
        for i, line in enumerate(lines, 1):
            if not SAFE_RE.search(line):
                continue
            if f.suffix == ".py" and line.lstrip().startswith("#"):
                continue
            if any(a.search(line) for a in SAFE_ALLOW):
                continue
            # internal stopword lists / system-prompt guardrails are not output
            if f.name == "ask.py" and (re.match(r'\s*"safe",\s*$', line) or "Never use the word" in line):
                continue
            if f.suffix in (".ts", ".tsx") and "//" in line and line.index("//") < SAFE_RE.search(line).start():
                continue
            bad += 1
            fail(f"{rel(f)}:{i}: affirmative 'safe' wording: {line.strip()[:140]}")
    if bad == 0:
        ok("no 'safe'/'safer'/सुरक्षित/సురక్షిత in user-facing English, Hindi or Telugu text")


# ----------------------------------------------------------------- 6. links
LINK_RE = re.compile(r"!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
HTML_SRC_RE = re.compile(r"""<(?:img|source|a)\b[^>]*?\b(?:src|href)=["']([^"']+)["']""", re.I)


def check_links() -> None:
    section("6. relative links and images")
    n = 0
    bad = 0
    for f in DOC_FILES:
        in_code = False
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if line.lstrip().startswith("```"):
                in_code = not in_code
                continue
            if in_code:
                continue
            targets = LINK_RE.findall(re.sub(r"`[^`]*`", "", line)) + HTML_SRC_RE.findall(line)
            for t in targets:
                if re.match(r"^(?:[a-z][a-z0-9+.-]*:|#|//)", t, re.I):
                    continue
                path = t.split("#", 1)[0].split("?", 1)[0]
                if not path:
                    continue
                n += 1
                from urllib.parse import unquote
                target = (f.parent / unquote(path)).resolve()
                if not target.exists():
                    bad += 1
                    fail(f"{rel(f)}:{i}: broken link/image -> {t}")
    if bad == 0:
        ok(f"{n} relative links/images resolve")


# -------------------------------------------------------------- 7. zero key
def clean_env() -> dict:
    env = {k: v for k, v in os.environ.items() if k not in KEY_VARS and not k.endswith("_API_KEY")}
    env["PYTHONIOENCODING"] = "utf-8"
    return env


def check_zero_key(skip_web: bool) -> None:
    section("7. zero-key gate (no API keys in the environment)")
    env = clean_env()
    py = sys.executable
    steps = [
        ("CLI household us", [py, "-m", "medclash", "--country", "us", "household", "Mom"]),
        ("CLI household in", [py, "-m", "medclash", "--country", "in", "household", "Mom"]),
        ("agent/ask.py", [py, "agent/ask.py", "Can Grandpa take Brufen for knee pain?"]),
    ]
    for name, cmd in steps:
        code, out = run(cmd, env=env, timeout=300)
        if "Traceback (most recent call last)" in out:
            fail(f"{name}: traceback without API keys:\n" + "\n".join(out.strip().splitlines()[-8:]))
        elif code != 0:
            fail(f"{name}: exit {code}:\n" + "\n".join(out.strip().splitlines()[-8:]))
        elif not out.strip():
            fail(f"{name}: no output")
        else:
            ok(f"{name}: exit 0, no traceback")
    if skip_web:
        warn("web build skipped (--skip-web)")
        return
    code, out = run(["npm", "run", "build"], cwd=ROOT / "web", env=env)
    if code != 0:
        fail("web build failed without API keys:\n" + "\n".join(out.strip().splitlines()[-12:]))
    else:
        ok("web build: ok")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prelaunch", action="store_true", help="LIVE_URL/VIDEO_URL placeholders only warn")
    ap.add_argument("--skip-tests", action="store_true", help="skip test suites, benchmark and zero-key runs")
    ap.add_argument("--skip-web", action="store_true", help="skip vitest and web build")
    a = ap.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    tests: dict = {}
    bench = None
    if not a.skip_tests:
        tests = check_tests(a.skip_web)
        bench = check_benchmark()
    check_placeholders(a.prelaunch)
    stats = load_stats()
    check_numbers(stats, tests, bench)
    check_safe()
    check_links()
    if not a.skip_tests:
        check_zero_key(a.skip_web)

    print("\n" + "=" * 60)
    if FAILS:
        print(f"PRELAUNCH CHECK FAILED: {len(FAILS)} failure(s), {len(WARNS)} warning(s)")
        return 1
    print(f"PRELAUNCH CHECK PASSED ({len(WARNS)} warning(s)). Information only, not medical advice.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
