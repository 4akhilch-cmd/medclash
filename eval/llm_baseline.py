"""Plain-LLM baseline: Gemini alone (no graph) vs MedClash on the same cases.

Each case is sent once per model, as one fixed prompt (see eval/llm_cases.py), at
temperature 0. Answers are cached per model in eval/.llm_cache.json (safe to
delete), so a restart never loses work. The report also scores "AI + graph"
(either checker catches it) and a factual check of duplicate-ingredient answers.

Run (needs GEMINI_API_KEY in the environment; free tier only):
    python eval/llm_baseline.py --models gemini-3.1-flash-lite,gemini-3.7-flash
    python eval/llm_baseline.py --offline      # rebuild the report from the cache
Outputs eval/llm_baseline.json and web/public/llm-baseline.json.
"""

from __future__ import annotations

import argparse
import json
import os
import time
from datetime import UTC, datetime
from typing import Any

import llm_cases as lc
import llm_scoring as sc

OUT_EVAL = lc.EVAL_DIR / "llm_baseline.json"
OUT_WEB = lc.REPO_ROOT / "web" / "public" / "llm-baseline.json"
CACHE = lc.EVAL_DIR / ".llm_cache.json"
# Strongest first; the top-level report fields come from the first complete run here.
MODEL_STRENGTH = ["gemini-3.7-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
TEMPERATURE = 0.0
CALL_GAP_S = 7.0
CALL_TIMEOUT_MS = 40_000
ATTEMPTS = 5
COMPACT_KEYS = ("id", "suite", "llm_verdict", "llm_types", "strict_pass", "lenient_pass")


class QuotaExhausted(RuntimeError):
    """The free daily quota for a model has run out."""


def _now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def _scrub(text: str) -> str:
    key = os.environ.get("GEMINI_API_KEY", "")
    return text.replace(key, "***") if key else text


def load_cache() -> dict[str, dict[str, dict[str, Any]]]:
    """{model: {"suite:id": {"text", "answered_at"}}}; an older flat cache is migrated."""
    if not CACHE.exists():
        return {}
    raw = json.loads(CACHE.read_text(encoding="utf-8"))
    if "models" in raw:
        return dict(raw["models"])
    nested: dict[str, dict[str, dict[str, Any]]] = {}
    for key, hit in raw.items():
        if hit.get("text"):
            nested.setdefault(hit["model"], {})[key] = {"text": hit["text"], "answered_at": hit["answered_at"]}
    return nested


def save_cache(cache: dict[str, dict[str, dict[str, Any]]]) -> None:
    tmp = CACHE.with_suffix(".tmp")
    tmp.write_text(json.dumps({"models": cache}, indent=1, ensure_ascii=False), encoding="utf-8")
    tmp.replace(CACHE)


def call_model(client: Any, model: str, prompt: str) -> str:
    """One answer, retrying busy or timed-out calls with backoff. Raises QuotaExhausted on a daily cap."""
    from google.genai import types

    config = types.GenerateContentConfig(temperature=TEMPERATURE, response_mime_type="application/json")
    delay = 8.0
    for attempt in range(ATTEMPTS):
        try:
            return client.models.generate_content(model=model, contents=prompt, config=config).text or ""
        except Exception as exc:  # the SDK raises several error types
            message = _scrub(str(exc))
            print(f"  {model} attempt {attempt + 1} failed: {message[:160]}", flush=True)
            if "PerDay" in message or (attempt == ATTEMPTS - 1 and "429" in message):
                raise QuotaExhausted(message[:300]) from None
            time.sleep(delay)
            delay = min(delay * 2, 90.0)
    return ""


def answer_all(model: str, cases: list[dict[str, Any]], cache: dict[str, Any]) -> str | None:
    """Fill the cache for one model. Returns the stop reason if the quota ran out."""
    from google import genai
    from google.genai import types

    options = types.HttpOptions(timeout=CALL_TIMEOUT_MS)
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options=options)
    answers = cache.setdefault(model, {})
    household = lc.household_text(lc.household())
    for case in cases:
        key = f"{case['suite']}:{case['id']}"
        if answers.get(key, {}).get("text"):
            continue
        try:
            text = call_model(client, model, lc.build_prompt(case, household))
        except QuotaExhausted as exc:
            return str(exc)
        if text:
            answers[key] = {"text": text, "answered_at": _now()}
            save_cache(cache)
        print(f"{model} {case['id']}: {'answered' if text else 'no answer'}", flush=True)
        time.sleep(CALL_GAP_S)
    return None


def case_record(case: dict[str, Any], model: str, text: str, graph: dict[str, Any]) -> dict[str, Any]:
    verdict, types, explanation, parse_ok = sc.parse_answer(text)
    return {
        "id": case["id"],
        "suite": case["suite"],
        "category": case["category"],
        "country": case["country"],
        "brands": case["brands_display"],
        "foods": case["foods_display"],
        "question": case.get("question"),
        "brand_keys": case["brand_keys"],
        "food_keys": case["food_keys"],
        "expected_verdict": case["expected_verdict"],
        "expected_rule": case["expected_rule"],
        "model": model,
        "parse_ok": parse_ok,
        "llm_verdict": verdict,
        "llm_types": types,
        "llm_explanation": explanation,
        **sc.score_case(case, verdict, types),
        **graph,
    }


def suite_summary(rows: list[dict[str, Any]], vocab: dict[str, str]) -> dict[str, Any]:
    return {
        **sc.summarize(rows),
        "graph": sc.summarize_graph(rows),
        "hybrid": sc.summarize_hybrid(rows),
        "explanation_check": sc.explanation_check(rows, vocab),
    }


def build_run(model: str, cases: list[dict[str, Any]], answers: dict[str, Any], ctx: dict[str, Any]) -> dict[str, Any]:
    done = [(c, answers[f"{c['suite']}:{c['id']}"]) for c in cases if f"{c['suite']}:{c['id']}" in answers]
    records = [case_record(c, model, a["text"], ctx["graph"][f"{c['suite']}:{c['id']}"]) for c, a in done]
    times = sorted(a["answered_at"] for _, a in done)
    return {
        "model": model,
        "run_at": f"{times[0]} to {times[-1]} (UTC)" if times else "",
        "complete": len(done) == len(cases),
        "answered": len(done),
        "suites": {s: suite_summary([r for r in records if r["suite"] == s], ctx["vocab"]) for s in lc.SUITES},
        "cases": records,
    }


def _strength(model: str) -> int:
    return MODEL_STRENGTH.index(model) if model in MODEL_STRENGTH else len(MODEL_STRENGTH)


def _compact(run: dict[str, Any]) -> dict[str, Any]:
    head = {k: run[k] for k in ("model", "run_at", "complete", "answered", "suites")}
    return head | {"cases": [{k: c[k] for k in COMPACT_KEYS} for c in run["cases"]]}


def build_report(runs: list[dict[str, Any]]) -> dict[str, Any]:
    """Top-level fields describe the strongest complete run; every run is listed in `runs`."""
    complete = sorted((r for r in runs if r["complete"]), key=lambda r: _strength(r["model"]))
    best = complete[0] if complete else {"model": "", "run_at": "", "suites": {}, "cases": []}
    return {
        "model": best["model"],
        "run_at": best["run_at"],
        "temperature": TEMPERATURE,
        "runs_per_case": 1,
        "prompt_template": lc.PROMPT_TEMPLATE,
        "suites": best["suites"],
        "cases": best["cases"],
        "runs": [_compact(r) for r in sorted(runs, key=lambda r: _strength(r["model"]))],
    }


def write_outputs(report: dict[str, Any]) -> None:
    OUT_EVAL.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_WEB.write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def _print_runs(runs: list[dict[str, Any]]) -> None:
    for run in runs:
        for suite, s in run["suites"].items():
            h = s["hybrid"]
            print(
                f"{run['model']} {suite} ({run['answered']} answered): AI strict {s['strict']}/{s['total']} "
                f"lenient {s['lenient']}/{s['total']} FA {s['false_alarms']}/{s['negatives']} | "
                f"AI+graph strict {h['strict']} lenient {h['lenient']} FA {h['false_alarms']} verified {h['verified']}"
            )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Gemini-alone baseline on the MedClash eval cases.")
    parser.add_argument("--models", default="gemini-3.1-flash-lite", help="Comma-separated models to answer now.")
    parser.add_argument("--offline", action="store_true", help="No model calls; rebuild the report from the cache.")
    args = parser.parse_args(argv)
    cases = lc.load_cases()
    cache = load_cache()
    for model in [] if args.offline else [m.strip() for m in args.models.split(",") if m.strip()]:
        stop = answer_all(model, cases, cache)
        if stop:
            print(f"{model}: free quota ended after {len(cache.get(model, {}))}/{len(cases)} cases: {stop[:120]}")
    ctx = {"graph": lc.graph_results(cases), "vocab": lc.ingredient_vocabulary()}
    runs = [build_run(m, cases, answers, ctx) for m, answers in cache.items() if answers]
    write_outputs(build_report(runs))
    _print_runs(runs)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
