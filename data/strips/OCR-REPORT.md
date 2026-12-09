# MedClash Real-World Strip & Box OCR Benchmark (`data/strips/OCR-REPORT.md`)

**Date:** 2026-12-09  
**Dataset:** 42 openly licensed real medication strip, blister, and box photos in `data/strips/open/` (38 drug-labeled photos + 4 generic blister packs; full URLs & licences in `data/strips/SOURCES.md`).  
**Engine tested:** Exact `web/src/ocr.ts` pipeline (`tesseract.js` v7 + self-hosted `web/public/tessdata/eng.traineddata.gz` + `buildCandidatePhrases` + 800-brand trigram matching) vs. adding a generic-ingredient fallback matcher.

---

## 1. Benchmark Accuracy Summary

| Pipeline Mode | Correct Drug Found (38 labeled meds) | Rate | Notes |
|---|---:|---:|---|
| **Current `web/src/ocr.ts` (Indian brand-only, no preprocessing)** | **3 / 38** | **7.9%** | Matched `Augmentin 1g` → `Augmentin 625 Duo`, `Levothyroxine 25mcg` → `Thyrox 25`, `Simvastatin Tabs 10mg` → `Satin 10mg`. |
| **+ Generic Ingredient Fallback (`ingredients.csv`, exact substring)** | **12 / 38** | **31.6%** | **4× improvement immediately** (`Rosuvastatin`, `Telmisartan`, `Amoxicillin`, `Levothyroxine`, `Escitalopram`, `Bisoprolol`, `Metformin`, `Aspirin`, `Diclofenac`, `Simvastatin`, etc.). |
| **Near-miss OCR hits rescuable with fuzzy ingredient + preprocessing** | **+6 / 38** | **~47.4% projected** | `omeprazo` → `Omeprazole`, `ETFORM N` → `Metformin`, `Dictofey` → `Diclofenac`, `Amlodipin` → `Amlodipine`, `aithromy cin` → `Azithromycin`, `Siofor 500` / `istformini` → `Metformin`. |
| **Synthetic clean Indian strips (`web/public/samples/*.png`)** | **3 / 3** | **100.0%** | `Dolo 650`, `Sinarest`, `Ecosprin 75` (high-contrast flat strips). |

---

## 2. Observed Failure Modes (Real-World Photos)

| Failure Mode | Count / Share | Concrete Examples from Benchmark |
|---|---:|---|
| **1. Generic/non-Indian box not in brand table** | **14 / 38 (37%)** | `04-rosuvastatin-teva`, `05-telmisartan-ratiopharm`, `12-escitalopram-20mg`, `39-metformin-500mg`, `57-diclofenac-aurobindo` — Tesseract read the generic ingredient cleanly, but brand-only matching missed them or produced false Indian-brand collisions (`Roles 20`, `Almefkem 500mg`). |
| **2. Foil glare, low contrast & curved blister distortion** | **11 / 38 (29%)** | `54-omeprazole-losec` (`"omeprazo"`), `56-diclofenac-duo` (`"Dictofey"`), `41-metformin` (`"ETFORM N"`), `61-azithromycin-sumamed` (`"aithromy cin"`), `58-atorvastatin-amlator` (`"LATO"`). |
| **3. Zero-text / pill-only close-ups / rotated foil** | **5 / 42 (12%)** | `50-ibuprofen-200mg` (`0` chars), `51-ibuprofen-amneal` (`2` chars), `63-losartan-cozaar` (`0` chars), `42-omeprazole-prilosec` (vertical pill foil). |
| **4. Non-English / Cyrillic / non-Latin packaging** | **5 / 38 (13%)** | `18-bisoprolol-concor` (Russian Cyrillic + `(Bisoprolol)` in English), `60-azithromycin` (Cyrillic), `03-metformin-siofor` (Czech), `09-amoxicillin` (Dutch `Amoxicilline/clavulaanzuur`). |
| **5. False-positive brand collisions on short/numeric tokens** | **3 / 38 (8%)** | `09-amoxicillin-augmentin` matched `Aten-H 25 (0.98)` because `"25"` + noisy `"ten"` hit `Aten-H 25`; `12-escitalopram` hit `Roles 20 (0.80)`. |

---

## 3. Exact Fixes for the team in `web/`

1. **Add Canvas Image Preprocessing before Tesseract (`web/src/ocr.ts`):**
   - Before calling `worker.recognize(imageSource)` in `recognizeStripImage()`, draw the image onto an offscreen `<canvas>` (in browser), upscale if `width < 1000` (2×), convert to **grayscale**, apply **contrast stretching (min–max luminance normalization)** + mild **adaptive thresholding / unsharp mask** to suppress silver-foil glare.
   - If the first pass yields `< 12` alphanumeric characters, automatically retry at `90°` and `270°` rotation (handles vertical blister strips).
2. **Add Generic Ingredient Fallback Matching (`web/src/ocr.ts` + `web/src/db.ts`):**
   - Add a `matchIngredientsFromOcr(ocrText)` fallback in `web/src/ocr.ts` that matches OCR lines (including whitespace-collapsed tokens like `"aithromy cin"` → `"aithromycin"` and common spellings like `acetaminophen` → `paracetamol`, `amoxicillin` → `amoxycillin`, `amlodipin` → `amlodipine`) against all 68 `Ingredient` names using **trigram overlap ≥ 0.55** (or Levenshtein distance ≤ 2 for words ≥ 7 chars).
   - When an ingredient matches (e.g., `Rosuvastatin` or `Metformin`) with no exact Indian brand match, let the caregiver pick the matching generic ingredient or its top Indian brand equivalent in the UI!
3. **Add OCR Character-Substitution Normalization & Tighten False-Positive Guards (`web/src/ocr.ts:123–232`):**
   - Normalize common foil-OCR confusions inside alphabetic tokens (`0→o`, `1→l/i`, `5→s` when surrounded by letters, e.g., `D0L0 650` → `DOLO 650`, `AT0RVA` → `ATORVA`).
   - Require `>= 4` alphabetic characters in `phrase` before matching a brand with a numeric suffix (prevents `"25"` + noisy tokens from colliding with `Aten-H 25` or `Roles 20`).
   - Lower `rawScore` threshold slightly (`0.55` instead of `0.62`) **only** when `overlap >= 0.50` and alphabetic prefix matches, while keeping `>= 0.72` suppression when an exact `>= 0.90` hit exists.
4. **Capture UX Guidance (`web/src/components/StripScanner.tsx`):**
   - Add a 1-line helper tip under the camera/upload button: *"Tip: Lay the strip flat and tilt slightly away from overhead light to avoid silver-foil glare."*
   - When OCR returns `< 10` characters or 0 matches, show a direct **"Type brand name instead"** focus button into the hybrid search box.
