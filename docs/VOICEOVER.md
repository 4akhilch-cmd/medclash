# MedClash: 122-second voiceover and captions (`docs/VOICEOVER.md`)

**Delivery:** calm, natural, about 2.3 words per second, read over the 1920x1080 video produced by `demo/record-demo.mjs`. The video is recorded from the live production build (`vite preview` of `web/dist`) and cut to length by the script. `demo/out/medclash-demo.srt` carries exactly these lines, split by sentence.
**Framing:** US first (Tylenol + NyQuil), India as the hardest case. Never call a combination "safe": say "no clash found in our data" and end with the disclaimer.
**Numbers (all from real runs):** main benchmark 40/40 vs flat table 9/40 (`eval/RESULTS.md`); blind held-out v2 24/40 with 0 false alarms on 6 negative controls (`eval/HELDOUT-V2.md`); 99 Python tests (`pytest tests agent/tests`) and 49 web tests, so the narration says "over 90" and "over 45". Label doses for Mom: Tylenol Extra Strength 2 caplets 3x daily = 3,000 mg plus NyQuil 2 at bedtime + 2 overnight = 1,300 mg, so 4,300 mg/day against the 4,000 mg limit (`data/packs/us/household.csv`).

## Scene list (timings from `demo/out/scenes.json`, last recorded run)

| Time | Scene | On screen |
|---|---|---|
| 0:00 - 0:07 | 1. US hook | Mom's cabinet, red MAJOR duplicate-acetaminophen card (Tylenol Extra Strength + NyQuil), Play path |
| 0:07 - 0:13 | 2. Switch to India | Country select switches to India (pack load trimmed) |
| 0:13 - 0:37 | 3. Dolo 650 + Sinarest | Dolo 650 and Sinarest strips read offline, red duplicate paracetamol card, 650 + 500 = 1,150 mg per dose |
| 0:37 - 0:50 | 4. Grandpa's cabinet | 5 medicines, 4 clashes, path playback; amber card: no swaps, ask a pharmacist (ARB + diuretic) |
| 0:50 - 1:03 | 5. Swap suggestion | Dad: Omez 20 to Facid 20 (famotidine) via NOT EXISTS, Apply swap, clashes drop |
| 1:03 - 1:13 | 6. Dad + grapefruit | Dad + grapefruit juice, CYP3A4 path to atorvastatin |
| 1:13 - 1:21 | 7. Hindi / Telugu | Language select |
| 1:21 - 1:37 | 8. Why a graph + benchmarks | Live comparison panel, then the benchmark card (40/40 vs 9/40; blind 24/40 vs 13/40) |
| 1:38 - 1:49 | 9. Cypher playground | Read-only Run, then a write attempt is blocked |
| 1:50 - 2:02 | 10. Offline + close | Network cut, cabinets still switch; closing card with the hero line |

## Narration

### 0:00 - 0:07 · US hook

> "Mom's label doses of Tylenol and NyQuil: same acetaminophen, 4,300 milligrams a day against a 4,000 limit."

### 0:07 - 0:13 · Switch to India

> "Same graph, any country. One tap, and we're in India, the hardest case."

### 0:13 - 0:37 · Dolo 650 + Sinarest

> "India has hundreds of brand names for one molecule. Scan a Dolo 650 strip and a Sinarest strip, offline in the browser. Both are paracetamol: 650 plus 500 is 1,150 milligrams in one dose."

### 0:37 - 0:50 · Grandpa's cabinet

> "Grandpa's cabinet: five medicines, four clashes, all rooted in one painkiller. He also takes a blood-pressure pill and a water pill, so MedClash suggests no swaps here. Ask a pharmacist."

### 0:50 - 1:03 · Swap suggestion

> "Dad's stomach pill blocks the enzyme that activates his heart pill. The swap with no clash found in our data is famotidine, verified by NOT EXISTS. Apply it, and the clashes drop."

### 1:03 - 1:13 · Dad + grapefruit

> "Add grapefruit juice, and Relate traces the CYP3A4 enzyme path from the juice to Dad's statin."

### 1:13 - 1:21 · Hindi / Telugu

> "Every explanation switches to Hindi or Telugu, for the family elders."

### 1:21 - 1:37 · Why a graph + benchmarks

> "Why a graph? On our 40-case benchmark, MedClash on Relate passes 40. A flat pairwise table passes 9. On a blind held-out set we never tuned against, we pass 24 of 40, with zero false alarms on 6 negative controls."

### 1:38 - 1:49 · Cypher playground

> "Everything is inspectable. This Cypher playground runs read-only queries on the live graph, and write attempts are blocked."

### 1:50 - 2:02 · Offline + close

> "It all runs offline, backed by over 90 Python tests and over 45 web tests. One graph for any family's medicine cabinet. Built on Relate. Information only, not medical advice."
