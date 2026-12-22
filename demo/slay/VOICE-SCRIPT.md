# MedClash Demo — Human Voice Recording Script (`demo/slay/VOICE-SCRIPT.md`)

Record each numbered line on your phone (Voice Memos / Recorder) as a separate file, or record only the scenes you want to replace. Drop the files into `demo/slay/voice/` using the exact file names below (`.m4a` or `.wav` — either works).

When `demo/record-slay.mjs` runs, any scene with a matching file in `demo/slay/voice/` automatically uses your recording instead of the synthetic voice and fits that scene's pacing to the length of your clip.

## Recording tips
- Speak at a calm, conversational pace in a quiet room (about 12–20 seconds per scene).
- Leave less than 0.5 seconds of silence at the start and end; the recorder trims extra silence automatically.
- **Pronunciation guide:**
  - `Sinarest` -> **Sigh-nah-rest**
  - `Paracetamol` -> **pair-ah-see-tah-mol**
  - `4,300` -> **four thousand three hundred** (clear "four")
  - `CYP2C19` -> **sip-two-see-nineteen**
  - `Brufen` -> **Broo-fen** (from ibuprofen)
  - `Diclofenac` -> **dye-kloh-fen-ack**
  - `Relate` -> **Reh-late**
  - `medclash.vercel.app` -> **medclash dot ver-sell dot app**
- **Never say** any medicine or combination is "safe", never say "100% offline", and never read match percentages aloud.

---

## Numbered lines (one file per scene)

### 1. `demo/slay/voice/01-mom-double-dose.m4a` (or `.wav`)
> Two everyday pills in Mom's cabinet — Dolo 650 for fever and Sinarest for a cold — both contain paracetamol. Together they reach 4,100 milligrams a day, over the 4,000 milligram adult limit. MedClash catches it in your browser, with no sign-up.

### 2. `demo/slay/voice/02-second-opinion.m4a` (or `.wav`)
> AI proposes, the graph proves. Tap the optional Gemini second opinion, and it flags the same paracetamol overlap. MedClash then checks that finding against a local graph database and links straight to the verified proof path.

### 3. `demo/slay/voice/03-graph-path-us.m4a` (or `.wav`)
> Switch to the United States and the same graph catches Tylenol Extra Strength plus NyQuil: 4,300 milligrams a day of acetaminophen, a leading cause of liver emergency visits. Every hop traces from brand to ingredient, and maps the daily schedule.

### 4. `demo/slay/voice/04-pair-grid.m4a` (or `.wav`)
> Look at Grandpa's five medicines. Instead of hiding blind spots, the pair grid maps every medicine pair: which ones clash, which ones were checked in our data, and which ones have limited coverage, never calling an unchecked pair clear.

### 5. `demo/slay/voice/05-swap-and-refusal.m4a` (or `.wav`)
> For Dad, his stomach pill blocks the CYP2C19 enzyme that activates his heart pill. Relate verifies a famotidine swap with NOT EXISTS, and his clashes drop. Now switch to Grandpa: with a blood-pressure pill and a water pill, MedClash refuses to suggest any swap and tells you to ask a pharmacist.

### 6. `demo/slay/voice/06-caregiver-qa.m4a` (or `.wav`)
> Caregivers can also ask in plain words. One tap asks whether Grandpa can take Brufen for knee pain. The answer is no: the graph returns his aspirin and diclofenac clash paths, backed by FDA label sources.

### 7. `demo/slay/voice/07-scanner-confirm.m4a` (or `.wav`)
> No one wants to type unfamiliar drug names. The on-device strip scanner reads the pack twice. When glare hides the strength, MedClash refuses to guess, shows the cropped ink, and stops on please confirm so a human picks the exact dose.

### 8. `demo/slay/voice/08-languages-sheet.m4a` (or `.wav`)
> Every warning switches cleanly to Hindi or Telugu, with a large-text mode so family elders can read it clearly. Switch back to English and open the one-page Doctor Visit Sheet, ready to print or share at the pharmacy.

### 9. `demo/slay/voice/09-under-the-hood.m4a` (or `.wav`)
> Under the hood runs Relate, a real graph database compiled to WebAssembly inside the browser. Open the read-only Cypher playground on Mom's cabinet: live queries return real clash rows, and write attempts are blocked directly by the engine.

### 10. `demo/slay/voice/10-honest-benchmark.m4a` (or `.wav`)
> Here is the honest result on a blind set of 40 cases written after the build: Gemini alone scores 36, the graph alone scores 26, and both together reach 37, with zero false alarms on six clean controls. On our own 40 cases, the graph scores 40 and a flat table scores 9.

### 11. `demo/slay/voice/11-limits-close.m4a` (or `.wav`)
> Our biggest remaining gap: all 14 blind-set misses for the graph are brands not in our database yet, and this data is not yet reviewed by a licensed pharmacist. Core graph checks run on your device; the optional AI opinion is online. Try MedClash at medclash.vercel.app. Information only, not medical advice.

---

## How to rebuild with your own recordings
1. Place any `.m4a` or `.wav` files in `demo/slay/voice/` using the exact IDs above.
2. From `demo/`, run:
   - Draft: `node record-slay.mjs`
   - Final: `node record-slay.mjs --final`
   - Single scene test: `node record-slay.mjs --scene 01-mom-double-dose`
