# Read-Twice Medicine Strip Scanner (`docs/OCR.md`)

MedClash reads medicine strips and boxes **on your device** using self-hosted Tesseract.js (`web/public/tessdata/eng.traineddata.gz`) and the local Relate WASM knowledge graph. No photo leaves the user's device, and scanning makes zero third-party network requests.

## How the read-twice rule works

1. **Two independent readings of one photo (`web/src/ocrReader.ts`, `web/src/ocrPixels.ts`):**
   - **Reading 1:** whole-image contrast stretch (2nd–96th percentile) + mild 3×3 unsharp mask + Tesseract automatic page segmentation (`PSM 3`). If fewer than 16 alphanumeric characters are read upright, it also tries 90° and 270°.
   - **Reading 2:** local neighbourhood contrast normalization (suppresses silver-foil glare and uneven shadows) + Tesseract sparse-text mode (`PSM 11`).
2. **Agreement verdict (`web/src/ocrVerdict.ts`, `web/src/ocrLookAlikes.ts`, `web/src/ocrNameMatch.ts`):**
   - A medicine is marked **Verified** only when **both** readings independently agree on the exact same brand and strength, with full name score (`1.0`), margin `>= 0.08` over the closest look-alike in the catalogue (including directional dropped-digit and short-suffix checks), and minimum word confidence `>= 60`.
   - Anything else (single reading, disagreement, partial name/strength, look-alike risk, low confidence, or ingredient-only match) is marked **Please confirm** with up to 3 tappable choices and **cannot** enter the cabinet until the user taps a choice.
   - If neither reading finds a plausible brand or ingredient, the scanner reports **Can't read** and offers a 1-tap jump to brand search.

---

## Synthetic Sample Evaluation

> **Important:** the matching rules were tuned on these images, so this is not an independent test. All 104 test images below are **synthetic sample strips** rendered by `web/scripts/make-scan-samples.mjs` (foil texture, blister pockets, and simulated blur/tilt/glare/low-contrast/noise), **not real medicine packs**.

### 1. Synthetic Benchmark Set (`web/tests/fixtures/scan/`, 96 images)

16 synthetic strips (12 listed in the India/US catalogues + 4 unlisted strengths/variants: `Dolo-500`, `Telma 80`, `Combiflam Plus`, `Ecosprin Gold 75`) × 6 conditions (`clean`, `blur`, `rotated`, `glare`, `low-contrast`, `dim-noisy`).

| Outcome | Count | Share | Notes |
|---|---:|---:|---|
| **Verified (correct)** | **39** | 40.6% | Exact brand & strength agreed by both passes |
| **Verified (wrong)** | **0** | **0.0%** | Zero wrong Verified across all 96 images (including all 24 unlisted strips) |
| **Please confirm** | **51** | 53.1% | 25 listed with true brand in top 3; 23 unlisted safely held for confirmation; 3 listed ingredient-only fallback |
| **Can't read** | **6** | 6.3% | 5 heavily degraded/rotated listed strips + 1 blurred unlisted strip |
| **Total** | **96** | 100.0% | Synthetic images (`web/tests/fixtures/scan/labels.json`) |

#### Breakdown by synthetic condition

| Condition | Verified (right) | Verified (wrong) | Please confirm | Can't read |
|---|---:|---:|---:|---:|
| `clean` | 10 | 0 | 6 | 0 |
| `low-contrast` | 11 | 0 | 5 | 0 |
| `dim-noisy` | 9 | 0 | 7 | 0 |
| `blur` | 7 | 0 | 8 | 1 |
| `glare` | 2 | 0 | 13 | 1 |
| `rotated` (9° tilt) | 0 | 0 | 12 | 4 |

### 2. In-App One-Tap Sample Strips (`web/public/samples/`, 8 images)

4 India samples + 4 US samples, each explicitly labelled in the UI as a synthetic sample image (including 1 hard glare sample per country designed to end in **Please confirm**):

| Outcome | Count | Samples |
|---|---:|---|
| **Verified (correct)** | **6** | `dolo-650`, `ecosprin-75`, `sinarest`, `tylenol-500`, `nyquil`, `plavix-75` |
| **Please confirm (3 choices)** | **2** | `ecosprin-glare` (India), `eliquis-glare` (US) |
| **Can't read** | **0** | — |
| **Wrong Verified** | **0** | — |

---

## Measured Scan Time on This PC

Measured in Node (`web/tests/ocrNodeIo.ts`, warm single local Tesseract.js v7 worker, two full passes per image) across the 96 synthetic benchmark images:

- **Median:** `1,495 ms` (~1.5 s per strip)
- **Mean:** `1,822 ms` (~1.8 s per strip)
- **Min / Max:** `1,119 ms` – `4,267 ms` (slowest cases are tilted strips that trigger 90°/270° orientation checks)
- **In-app 8 sample strips:** `1,224 ms` – `1,509 ms` per strip once the local worker is warm (initial cold worker boot takes ~2–4 s on first open).

*Information only, not medical advice. Always verify the physical medicine strip with your doctor or pharmacist.*
