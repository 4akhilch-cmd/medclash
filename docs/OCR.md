# Read-Twice Medicine Strip Scanner (`docs/OCR.md`)

Checking runs on your device. Photos stay on your device with the **private reader**, which uses self-hosted Tesseract.js (`web/public/tessdata/eng.traineddata.gz`) and the local Relate WASM knowledge graph with zero third-party network requests. If you choose **AI reading** in the scanner window, that photo goes to Google Gemini to copy the medicine names, MedClash does not store it, and matching and clash checking still run on your device.

## How the read-twice rule works

1. **Two independent readings of one photo (`web/src/ocrReader.ts`, `web/src/ocrPixels.ts`):**
   - **Sizing:** Photos wider than `1200 px` are scaled down to `1200 px`; only genuinely small images (`< 720 px`) are upscaled up to `1.6×` (capped at `1200 px`).
   - **Reading 1:** whole-image contrast stretch (2nd–96th percentile) + 3×3 unsharp mask on low-contrast photos (skipped on full-contrast photos so grain is not amplified) + Tesseract automatic layout (`PSM 3`). If fewer than 16 confident alphanumeric characters (`confidence >= 60`) are read upright, it tries single-block layout (`PSM 6`) on the same upright pixels, then `90°` and `270°` for sideways strips.
   - **Reading 2:** local neighbourhood contrast normalization (evens out silver-foil glare and uneven shadows) + Tesseract sparse-text mode (`PSM 11`).
2. **Agreement verdict (`web/src/ocrVerdict.ts`, `web/src/ocrLookAlikes.ts`, `web/src/ocrNameMatch.ts`, `web/src/ocrIngredients.ts`):**
   - A medicine is marked **Verified** only when **both** readings independently agree on the exact same brand and strength, with full name score (`1.0`), margin `>= 0.08` over the closest look-alike in the catalogue (including directional dropped-digit and short-suffix checks), and minimum word confidence `>= 60`.
   - Low-confidence noise words (`< 40`) and low-confidence short 2–3 letter brand hits are ignored. Shorter ingredient names shadowed inside a longer matched ingredient (such as `ofloxacin` inside `ciprofloxacin`) are dropped.
   - Anything else (single reading, disagreement, partial name/strength, look-alike risk, low confidence, or ingredient-only match) is marked **Please confirm** with up to 3 tappable choices and **cannot** enter the cabinet until the user taps a choice.
   - If neither reading finds a plausible brand or ingredient, the scanner reports **Can't read** and offers a 1-tap jump to brand search.

---

## 1. Real-Photo Evaluation (`data/strips/open/`, 38 openly licensed photos)

> **Important:** The scanner rules were tuned with these 38 real photos visible, so this is **not** an independent held-out test. All numbers below—including misses, wrong suggestions, and slow cases—are reported as measured.

### What is in these 38 photos

These 38 photos come from Wikimedia Commons (`data/strips/SOURCES.md`) and represent real-world medicine photography rather than clean studio strips. Most are European or US generic boxes and bottles whose brands are not in the Indian brand catalogue, and 11 of the 38 cannot be read by English text OCR at all (bare pills without boxes, Chinese or Ukrainian Cyrillic boxes, a chemical diagram, and a French pregnancy-warning side with no drug name).

### Actual two-reading app engine (`web/tests/ocrRealPhotosEval.ts`, India catalogue)

Judged by the active ingredient named in each file (with manual visual checks on ambiguous packs):

| Outcome (38 real photos) | Before | After | Plain-language notes |
|---|---:|---:|---|
| **Verified (right)** | 0 (0.0%) | **0 (0.0%)** | Expected: these European/US generic boxes do not match an exact Indian brand+strength in the catalogue |
| **Verified (WRONG)** | 0 (0.0%) | **0 (0.0%)** | Zero wrong auto-verifications across all 38 real photos |
| **Please confirm — right medicine or ingredient in choices** | 16 (42.1%) | **21 (55.3%)** | +5 photos rescued (including sideways `Diabetmin`, `Rosuvastatin`, `Levothyroxine`, `Augmentin`, `Ciprofloxacin`, `Bloxazoc`); before-count also included 1 accidental 2-letter `LR` hit |
| **Please confirm — WITHOUT right medicine or ingredient** | 6 (15.8%) | **2 (5.3%)** | Bad cases kept in: 1 chemical-structure diagram matched `Ena 5mg`; 1 combo box (`Amlator`, Atorvastatin + Amlodipine) suggested `Amlong` (Amlodipine), while the filename only labels `atorvastatin` |
| **Can't read** | 16 (42.1%) | **15 (39.5%)** | 11 are unreadable bare pills / non-Latin / warning-only faces; 4 are angled or curved boxes where OCR still missed the name (`Lozap`, `Augmentin 1g`, `Metformin` bottle, `Diclofenac Duo`) |
| **Median / Mean / Max scan time** | 6.16 s / 6.91 s / 22.94 s | **3.69 s / 4.48 s / 16.38 s** | Typical scan is now under 5 seconds; worst cases are noisy/blank pill photos that trigger extra layout & rotation attempts |

### Legacy single-reading text matcher (`web/tests/ocrBenchmark.test.ts`, 60% threshold)

- **Before:** `22 / 38` (`57.9%`, failing the 60% check) — unconditional `0.65` unsharp masking amplified film grain on `41-metformin-metformin-jpg.jpg` and erased `ETFORM N`.
- **After:** **`23 / 38` (`60.5%`, passing)** — skipping unsharp masking on already full-contrast photos (`span >= 210`) plus stem matching on long ingredient aliases restored `41-metformin` without lowering the threshold or special-casing any file.

---

## 2. Synthetic Sample Evaluation

> **Important:** The matching rules were also tuned on these images, so this is not an independent test. All 104 images below are **synthetic sample strips** rendered by `web/scripts/make-scan-samples.mjs` (foil texture, blister pockets, and simulated blur/tilt/glare/low-contrast/noise), **not real medicine packs**.

### Synthetic Benchmark Set (`web/tests/fixtures/scan/`, 96 images)

16 synthetic strips (12 listed in the India/US catalogues + 4 unlisted strengths/variants: `Dolo-500`, `Telma 80`, `Combiflam Plus`, `Ecosprin Gold 75`) × 6 conditions (`clean`, `blur`, `rotated`, `glare`, `low-contrast`, `dim-noisy`).

| Outcome | Count | Share | Notes |
|---|---:|---:|---|
| **Verified (correct)** | **37** | 38.5% | Exact brand & strength agreed by both passes |
| **Verified (WRONG)** | **0** | **0.0%** | Zero wrong Verified across all 96 images (including all 24 unlisted strips) |
| **Please confirm** | **55** | 57.3% | Listed strips with partial/glare/blur/tilt plus unlisted variants held for human confirmation |
| **Can't read** | **4** | 4.2% | Down from 6/96 (2 tilted strips rescued into Please confirm by the `PSM 6` fallback) |
| **Total** | **96** | 100.0% | Synthetic images (`web/tests/fixtures/scan/labels.json`) |

#### Breakdown by synthetic condition

| Condition | Verified (right) | Verified (wrong) | Please confirm | Can't read |
|---|---:|---:|---:|---:|
| `clean` | 10 | 0 | 6 | 0 |
| `low-contrast` | 11 | 0 | 5 | 0 |
| `dim-noisy` | 9 | 0 | 7 | 0 |
| `blur` | 5 | 0 | 10 | 1 |
| `glare` | 2 | 0 | 13 | 1 |
| `rotated` (9° tilt) | 0 | 0 | 14 | 2 |

### In-App One-Tap Sample Strips (`web/public/samples/`, 8 images)

4 India samples + 4 US samples, each explicitly labelled in the UI as a synthetic sample image (including 1 hard glare sample per country designed to end in **Please confirm**):

| Outcome | Count | Samples |
|---|---:|---|
| **Verified (correct)** | **6** | `dolo-650`, `ecosprin-75`, `sinarest`, `tylenol-500`, `nyquil`, `plavix-75` |
| **Please confirm (3 choices)** | **2** | `ecosprin-glare` (India), `eliquis-glare` (US) |
| **Can't read** | **0** | — |
| **Verified (WRONG)** | **0** | — |

---

## Measured Scan Time on This Laptop

Measured in Node (`web/tests/ocrNodeIo.ts`, warm local Tesseract.js v7 worker, two full passes per image):

- **38 real photos (`data/strips/open/`):** median **`3,689 ms`** (~3.7 s), mean **`4,475 ms`** (~4.5 s), max **`16,381 ms`** (down from median 6,161 ms, mean 6,908 ms, max 22,944 ms).
- **96 synthetic benchmark strips:** median **`1,375 ms`** (~1.4 s), mean **`1,521 ms`** (~1.5 s), max **`3,135 ms`** (down from median 1,495 ms, mean 1,822 ms, max 4,267 ms).
- **In-app 8 sample strips:** **`737 ms` – `1,387 ms`** per strip warm (initial cold worker boot takes ~2–4 s on first open).

*Information only, not medical advice. Always verify the physical medicine strip with your doctor or pharmacist.*
