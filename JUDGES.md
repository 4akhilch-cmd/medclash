# MedClash: Judge Guide (3-Minute Path)

**AI proposes, the graph proves: an AI second opinion on a family's medicines, checked against a graph you can inspect.**

**The one-minute version.** Open the app and press **Watch the AI miss Zocor 40 + Norvasc 5** (which opens *Why not just ask an AI?*). The app's fast Flash-Lite AI (3 runs: 18 `gemini-3.5-flash-lite`, 12 `gemini-3.1-flash-lite`) answered 59 of 60 single cases right, but on 10 full shelves it found every clash on only 2 to 5 of them (27-30 of 39), missing Zocor 40 with Norvasc 5 all three times. The graph alone finds 30 of 39 (3 of 10 shelves), and together they find 36-37 (7-8 of 10). On a stronger model (`gemini-3.6-flash`, 2 full runs; run 3 capped by free-tier quota after 1 shelf), AI recall closes most of the gap at 38-39 of 39 (9-10 of 10 shelves), yet even at temperature 0 it still dropped Dytor 10 + Brufen 400 on run 2 and took a median 22.9 s/shelf; with the graph it hits 39 of 39 (10 of 10 shelves) on both runs. Press **Open that shelf** to see it on screen.

**Live app (nothing to install, no key):** **[medclash.vercel.app](https://medclash.vercel.app)** · **[Demo video](https://youtu.be/kekd3A145_Q)**

**Under the hood:** the **Why** tab's **Under the hood** button (or [medclash.vercel.app/?judge=1](https://medclash.vercel.app/?judge=1)) runs the graph engine's own demos in one click: the store in your browser, multi-hop paths, swap suggestions, typo-tolerant search, a read-only query box, and *Try to break it*. Feature by feature: [`docs/RELATE.md`](docs/RELATE.md).

**One click to a clash:** [US Mom: Tylenol + NyQuil, 4,300 mg/day](https://medclash.vercel.app/#country=us&person=Mom) · [India Mom: Dolo 650 + Sinarest, 4,100 mg/day](https://medclash.vercel.app/#country=in&person=Mom)
**It knows when to step back:** India **Grandpa** takes an ARB, a diuretic and an NSAID, so instead of swaps he gets *"Ask a pharmacist before changing anything in this cabinet"* ([`high_risk_cabinet.cypher`](queries/high_risk_cabinet.cypher)); **Dad** gets a swap (Omez blocks the enzyme that activates Clopilet; famotidine has no clash path). A misspelt name resolves (`Sinarast`), but an unknown or ambiguous one (`Tylenol`: 10 products) is shown as *not checked*, never as a guess.
**Disclaimer:** *Information only, not medical advice. Check with your doctor or pharmacist.*

---

## The 3-minute path

1. **Open the live app** (**[medclash.vercel.app](https://medclash.vercel.app)**). It loads a Relate graph into your browser with WebAssembly; checking runs on your device with no account or key. Photos stay on your device with the private reader; if you choose AI reading, that photo goes to Google Gemini and MedClash does not store it.
2. **US example (about 20 s).** The country switch defaults to your locale; pick **United States**, preset **Mom** (`Tylenol Extra Strength 500` + `NyQuil Severe Cold & Flu`). The duplicate-ingredient card shows `NyQuil -[CONTAINS]-> Paracetamol <-[CONTAINS]- Tylenol` with a 4,300 mg/day sum at label doses (over the 4,000 mg adult limit, so MAJOR) and the FDA source. Adverse drug events send [more than 1.5 million people a year](https://www.cdc.gov/medication-safety/data-research/facts-stats/index.html) to US emergency departments, by the CDC's count, and nearly 500,000 to a hospital bed.
3. **Switch to India (about 20 s): same check, different brands.** Preset **Mom** (`Dolo 650`, `Sinarest`, `Pan 40`): one ingredient, many brands (77 of the 1,056 Indian brands in our data contain paracetamol), **4,100 mg/day** vs the 4,000 mg/day [FDA adult limit](https://www.fda.gov/drugs/information-drug-class/acetaminophen-information). Try **Grandpa** for the dual-NSAID path and the NSAID + ARB + diuretic "triple whammy", and type `Bruffen` or `Doloo` to see typo-tolerant fulltext + vector search.
4. **The proof (about 20 s).** Press **See why** on any warning, or the **Why** tab: the map shows each medicine, what it contains and where two paths meet. Tap any item to follow it. On India **Dad**, **See this swap** tries an alternative that passed the `NOT EXISTS` query.
5. **AI second opinion (about 20 s).** Click **Ask AI to check**. Google Gemini reviews the same list on its own (sending only medicine and food names), and each finding is marked *confirmed by both*, *AI only, not verified* or *graph only*. If Gemini is busy, a recorded real answer is shown and labelled. On 10 full shelves (39 known clashes): the app's Flash-Lite AI (3 runs: 18 `gemini-3.5-flash-lite`, 12 `gemini-3.1-flash-lite`) gets **27-30** (2-5 of 10 shelves), graph alone **30** (3 of 10), together **36-37** (7-8 of 10; `python eval/cabinet_check.py`). On the stronger `gemini-3.6-flash` (2 full runs; run 3 hit free-tier daily quota after `cab-us-01`, 4/4): **38-39** alone (9-10 of 10 shelves; missed `Dytor 10 + Brufen 400` on run 2), **39** (10 of 10) with the graph (`python eval/frontier_cabinet_run.py --score-only`; Pro-tier models have 0 free-tier quota on our key). On 60 single cases the app's AI gets **59**, the graph **40**, with **0 false alarms on 18 clean pairs** ([`eval/LLM-BASELINE.md`](eval/LLM-BASELINE.md)). Under the warnings, open the line that counts the pairs to see which ones we could not check.
6. **Food, vitamins and photos (about 20 s).** Type `creamed spinach` or `oatmeal` in the search box: the graph walks from the meal to the food to the medicine (251 meals and drinks). For a dish we do not list, Gemini says what it usually has, you add it, and the graph does the check.
7. **A hospital note (about 20 s).** On the first screen press **Paste a hospital discharge note** (or **Paste a note**). Gemini copies the medicines, counts and what was stopped; code checks each one really is in the note; you add them and the graph finds the clash. Score on 24 unseen notes: [`eval/notes/`](eval/notes/).
8. **Playground & scanner (about 20 s).** Open **More options > Cypher Playground** and run a read-only query; writes (`CREATE`, `MERGE`, GQL `INSERT`, ...) are rejected by Relate's own `db.classify` before execution. The photo scanner offers **AI photo reading** (sends that photo to Google Gemini, not stored by MedClash, and matches names on your device) alongside the **private on-device** read-twice strip scanner (Tesseract.js), which keeps photos on your device and has 0 wrong auto-verifications across 38 real Wikimedia photos (21 *Please confirm* with right medicine/ingredient in choices, 2 without, 15 *Can't read*) and 96 synthetic strips (37 Verified right, 0 wrong, 55 *Please confirm*, 4 *Can't read*); see [`docs/OCR.md`](docs/OCR.md).

---

## Optional: CLI, agent and MCP (local, zero keys)

```bash
python -m venv .venv && .venv/Scripts/activate      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -e .
python -m medclash --country us household Mom       # US pack
python -m medclash household all                    # India pack, all 3 cabinets
python agent/ask.py "Can Grandpa take Brufen for knee pain?"   # named queries only, quotes paths + sources
python agent/mcp_smoke.py                           # Relate's built-in MCP server over stdio (needs the relate CLI)
```

## Optional: full test suite and benchmark

```bash
pytest tests -q                                     # data, graph and query tests
pytest agent/tests -q                               # agent tests
cd web && npm install && npm run build && npx vitest run   # Vitest
node tests/a11y.mjs && node tests/no-false-clear.mjs && node tests/offline.mjs   # Playwright browser checks
python eval/older_adults_check.py                   # pairs geriatric specialists say to avoid: 182/182 (first check: 44 of 60)
python eval/benchmark.py                            # own 40-case dev set: 40/40 vs flat table 9/40
```

Reproduce the blind-set comparison (Gemini alone **36**, graph alone **26**, AI + graph **37**, 0/6 false alarms) from the saved Gemini answers with no API key: see the one-line command in [`README.md`](README.md#proof--benchmarks).

Everything else (Relate feature-by-feature table, architecture, scanner results, screenshots): [`README.md`](README.md), [`docs/RELATE.md`](docs/RELATE.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/OCR.md`](docs/OCR.md), [`docs/GUIDE.md`](docs/GUIDE.md).

---

## Flat Pairwise Table vs. Relate Graph (India pack, computed on `data/medclash.rl`)

A flat drug-interaction checker looks up one pair of generic names at a time (`INTERACTS_WITH`). Counts from `python -m medclash household <name>` on the three demo cabinets (spacing rules excluded):

| Demo Cabinet | Brands | Flat pairwise table | MedClash Relate graph | Missed by flat table | What the graph catches beyond pairwise |
|---|---:|---:|---:|---:|---|
| **Mom** | 3 | 0 | **1** | **1 (100%)** | Hidden duplicate `Paracetamol` across `Dolo 650` + `Sinarest` + daily mg sum |
| **Grandpa** | 5 | 3 | **4** | **1 (25%)** | 4-hop `SAME_CLASS` dual-NSAID (`Aspirin` + `Diclofenac`) |
| **Dad** | 3 | 1 | **2** | **1 (50%)** | `CYP2C19` enzyme-mediated path (`Omez 20` blocks `Clopilet 75` activation) |
| **Total** | **11** | **4** | **7** | **3 / 7 (43%)** | Brand-to-ingredient resolution, class and enzyme hops |
| **Dad + Grapefruit juice** | 3 + 1 food | 1 | **5** | **4 / 5 (80%)** | `Food -[:INHIBITS]-> Enzyme` paths (`CYP3A4`) |

- **Zero-clash swaps (`NOT EXISTS`):** A pairwise table cannot prove an alternative brand has *zero* duplicate-ingredient, same-class, enzyme or direct clashes against *every* other medicine and food in the cabinet at once.
