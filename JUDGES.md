# MedClash — Judge Evaluation Guide (1 / 3 / 5-Minute Paths)

**Live Browser App (`@relate/relate-wasm`):** `LIVE_URL` · **90-Second Demo Video:** `VIDEO_URL`  
**Disclaimer:** *Information only, not medical advice. Check with your doctor or pharmacist.*

---

## 1-Minute Path — Live Browser App (Zero Install)

1. Open `LIVE_URL` (loads `data/export/medclash.cypher` directly into in-memory `@relate/relate-wasm`, zero backend, zero API keys).
2. **Mom preset (`Dolo 650`, `Sinarest`, `Pan 40`):** See the red **Duplicate Ingredient** card (`Dolo 650 -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest`) summing daily paracetamol above the 4,000 mg/day FDA adult limit. Click **Show Cypher** to inspect the exact query executed in WASM.
3. **Dad preset (`Atorva 10`, `Clopilet 75`, `Omez 20`) + toggle `Grapefruit juice`:** See both drug-enzyme (`CYP2C19`) and food-enzyme (`Atorva 10 -> Atorvastatin -> CYP3A4 <- Grapefruit juice`) clash paths with FDA citations and `NOT EXISTS`-verified alternatives.
4. **Grandpa preset (`Ecosprin 75`, `Telma 40`, `Lasix 40`, `Voveran 50`, `Glycomet 500`):** See the 4-hop same-class dual-NSAID path (`Aspirin` + `Diclofenac`) plus the 3-drug NSAID + ARB + loop diuretic "triple whammy".
5. Try typing a typo like `Bruffen` or `Doloo` in the search box to see 64-dim char-trigram vector search running in Relate WASM.

---

## 3-Minute Path — CLI + Caregiver Agent + Relate MCP (Offline, Zero Keys)

```bash
# 1. Install in a fresh venv
python -m venv .venv
.venv/Scripts/activate          # macOS/Linux: source .venv/bin/activate
pip install relate-db==1.6.0 -e . pytest mcp google-genai

# 2. Check all 3 demo household cabinets directly against data/medclash.rl
python -m medclash household all

# 3. Ask the caregiver assistant (named Cypher queries only; quotes paths + FDA sources)
python agent/ask.py "Can Grandpa take Brufen for knee pain?"

# 4. Test transactional household memory (persists a TAKES edge in data/medclash.rl)
python agent/ask.py "Mom started Crocin Cold & Flu"

# 5. Test Relate's built-in MCP server over stdio (requires Relate CLI)
python agent/mcp_smoke.py
```

---

## 5-Minute Path — Full Test Suite & Browser-vs-`.rl` Parity

```bash
# Python data, query, and caregiver agent tests (includes hallucination refusal + ACID memory)
pytest tests agent/tests -v   # 72 tests: 48 in tests/ + 24 in agent/tests/

# Browser Relate WASM tests, 10-cabinet parity check against data/medclash.rl, and production build
cd web && npm install && npm test && npm run build   # 27 Vitest tests in 11 files

# Benchmark: 40-case ablation (40/40 vs 9/40 flat) plus the 30-case held-out set (17/30, honest misses in eval/HELDOUT-MISSES.md)
python eval/benchmark.py
```

---

## Flat Pairwise Table vs. Relate Graph (Computed on `data/medclash.rl`)

A traditional flat drug-interaction checker looks up one pair of generic names at a time (`INTERACTS_WITH`). Across the 3 demo household cabinets in `data/medclash.rl`, here is what a pairwise generic table finds vs. what MedClash's multi-hop Relate graph finds:

| Demo Cabinet | Brands in Cabinet | Flat Pairwise Table (`INTERACTS_WITH` only) | MedClash Relate Graph (Multi-Hop) | Missed by Pairwise Table | What the Graph Catches Beyond Pairwise |
|---|---:|---:|---:|---:|---|
| **Mom** | 3 | 0 | **1** | **1 (100%)** | Hidden duplicate `Paracetamol` across `Dolo 650` + `Sinarest` + daily mg sum |
| **Grandpa** | 5 | 3 | **4** | **1 (25%)** | 4-hop `SAME_CLASS` dual-NSAID (`Aspirin` + `Diclofenac`) + `NOT EXISTS` swap |
| **Dad** | 3 | 1 | **3** | **2 (67%)** | 4-hop `CYP2C19` / `CYP1A2` enzyme-mediated mechanism paths |
| **Total (3 cabinets, no food)** | **11** | **4** | **8** | **4 / 8 (50%)** | Brand-to-ingredient resolution, class/enzyme hops, `NOT EXISTS` swaps |
| **Dad + Grapefruit juice** | 3 + 1 food | 1 | **6** | **5 / 6 (83%)** | Multi-label `Food -[:INHIBITS]-> Enzyme` paths (`CYP3A4`) |

- **With food included across the 3 demo cabinets:** MedClash surfaces **11** verifiable paths vs. **4** in a pairwise table — **64% missed** by flat lookup.
- **Zero-clash swaps (`NOT EXISTS`):** A pairwise table cannot prove an alternative brand has *zero* duplicate-ingredient, same-class, enzyme, or direct clashes against *every* other medicine and food in the household cabinet at once.
