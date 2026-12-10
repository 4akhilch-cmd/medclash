# MedClash: 107-second voiceover and captions (`docs/VOICEOVER.md`)

**Delivery:** calm, natural, about 2.3 words per second, read over the 1920x1080 video produced by `demo/record-demo.mjs`. The video is recorded from the live production build (`vite preview` of `web/dist`) and cut to length by the script. `demo/out/medclash-demo.srt` carries exactly these lines, split by sentence.
**Framing:** US first (Tylenol + NyQuil), India as the hardest case. Never call a combination "safe": say "no clash found in our data" and end with the disclaimer.
**Numbers (all from real runs):** main benchmark 40/40 vs flat table 9/40 (`eval/RESULTS.md`); blind held-out v2 23/40 with 0 false alarms on 6 negative controls (`eval/HELDOUT-V2.md`); 48 + 24 Python tests; 37 web tests. Label doses for Mom: Tylenol Extra Strength 2 caplets 3x daily = 3,000 mg plus NyQuil 2 at bedtime + 2 overnight = 1,300 mg, so 4,300 mg/day against the 4,000 mg limit (`data/packs/us/household.csv`).

## Scene list (timings from `demo/out/scenes.json`, last recorded run)

| Time | Scene | On screen |
|---|---|---|
| 0:00 - 0:07 | 1. US hook | Mom's cabinet, red MAJOR duplicate-acetaminophen card (Tylenol Extra Strength + NyQuil), Play path |
| 0:07 - 0:13 | 2. Same graph, any country | Country select switches to India (pack load trimmed) |
| 0:13 - 0:34 | 3. Strip scanner | Dolo 650 and Sinarest strips read offline, red duplicate paracetamol card, 650 + 500 = 1,150 mg per dose |
| 0:34 - 0:43 | 4. Grandpa's cabinet | 5 medicines, 4 clashes, path playback hop by hop |
| 0:43 - 0:52 | 5. Swap suggestion | Voveran 50 to Calpol 500 via NOT EXISTS, never a same-class NSAID, clashes drop |
| 0:52 - 1:02 | 6. Enzyme path | Dad + grapefruit juice, CYP3A4 path to atorvastatin |
| 1:02 - 1:10 | 7. Hindi / Telugu | Language select |
| 1:10 - 1:24 | 8. Why a graph + benchmarks | Live comparison panel, then the benchmark card |
| 1:25 - 1:35 | 9. Cypher playground | Read-only Run, then a write attempt is blocked |
| 1:35 - 1:47 | 10. Offline + close | Network cut, cabinets still switch; closing card with the hero line |

## Narration

### 0:00 - 0:07 · US hook
> "Mom's label doses of Tylenol and NyQuil: same acetaminophen, 4,300 milligrams a day against a 4,000 limit."

### 0:07 - 0:13 · Same graph, any country
> "Same graph, any country. One tap, and we're in India, the hardest case."

### 0:13 - 0:34 · Strip scanner
> "India has hundreds of brand names for one molecule. Scan a Dolo 650 strip and a Sinarest strip, offline in the browser. Both are paracetamol: 650 plus 500 is 1,150 milligrams in one dose."

### 0:34 - 0:43 · Grandpa's cabinet
> "Grandpa's cabinet: five medicines, four clashes, all rooted in one painkiller. The path lights up hop by hop."

### 0:43 - 0:52 · Swap suggestion
> "The swap with no clash found in our data is Calpol, verified by NOT EXISTS, and never a same-class NSAID. Apply it, and the clashes drop."

### 0:52 - 1:02 · Enzyme path
> "Now Dad, plus grapefruit juice. Relate traces the CYP3A4 enzyme path from the juice to his statin."

### 1:02 - 1:10 · Hindi / Telugu
> "Every explanation switches to Hindi or Telugu, for the family elders."

### 1:10 - 1:24 · Why a graph + benchmarks
> "Why a graph? On our 40-case benchmark, MedClash on Relate passes 40. A flat pairwise table passes 9. On a blind held-out set we never tuned against, we pass 23 of 40, with zero false alarms on 6 negative controls."

### 1:25 - 1:35 · Cypher playground
> "Everything is inspectable. This Cypher playground runs read-only queries on the live graph, and write attempts are blocked."

### 1:35 - 1:47 · Offline + close
> "It all runs offline, backed by 48 plus 24 Python tests and 37 web tests. One graph for any family's medicine cabinet. Built on Relate. Information only, not medical advice."
