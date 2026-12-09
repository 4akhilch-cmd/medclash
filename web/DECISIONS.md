# MedClash Web (`web/`) Decisions Log

1. **Stack**: Vite 6 + React 19 + TypeScript (strict) + `@relate/relate-wasm` 1.6.0 + `cytoscape` + `lucide-react` + `vitest`.
   - Chosen for fast builds, strict type safety, zero runtime backend, and clean component structure for interactive Cytoscape path diagrams.
2. **Build-time data & query loading (Vite virtual module `virtual:medclash-assets`)**:
   - A custom Vite plugin checks `../data/export/medclash.cypher`, `../data/export/stats.json`, `../queries/*.cypher`, and `../queries/trigram_examples.json` at build/dev/test time.
   - Until AG-A commits those files, the plugin falls back seamlessly to `web/src/fixture.cypher` and `web/src/fallbackQueries.ts` (which strictly follow `docs/SPEC.md`).
   - As soon as AG-A's files appear, the build automatically switches to the real `.cypher` export and shared `queries/*.cypher` files without editing anything outside `web/`.
3. **Trigram vector hash**:
   - Pure TypeScript MD5 implementation (zero external crypto dep, works identically in browser & Node) matching Python `hashlib.md5(trigram.encode('utf-8'))` mod 64, 64-dim L2-normalised float32 vector.
   - Will be verified directly against `queries/trigram_examples.json` once AG-A creates it.
4. **Medical safety & UX**:
   - Permanent top/bottom disclaimer banner: *"Information only, not medical advice. Check with your doctor or pharmacist."*
   - Never uses the word "safe" for results; empty state says *"No clash found in our data."*
   - Every clash card leads with the visual multi-hop Cytoscape graph path, plain-English explanation, severity badge, source citation link, and expandable exact Cypher + parameters.

5. **Medicine strip OCR scanner (`web/src/ocr.ts`, `StripScanner.tsx`)**:
   - Uses `tesseract.js` v7 with self-hosted `@tesseract.js-data/eng` (`public/tessdata/eng.traineddata.gz`, 2.95 MB) so OCR runs 100% locally and offline with zero API keys.
   - Feeds OCR word n-grams directly into the existing Relate WASM 64-dim trigram vector index (`db.searchBrands`), filtered by real character-trigram overlap to prevent false positives on packaging words.
   - Ships 3 crisp canvas-rendered Indian medicine strip samples (`public/samples/dolo-650.png`, `sinarest.png`, `ecosprin-75.png`) verified by `web/tests/ocr.test.ts`.

6. **Multilingual support (`web/src/i18n.ts`)**:
   - Instant English / हिन्दी / తెలుగు toggle in the header persisted in `localStorage`.
   - Translates all UI labels, clash explanations, swap explanations, scanner strings, doctor visit sheet strings, and the medical disclaimer while preserving Indian brand, generic ingredient, enzyme, and drug-class names verbatim.

7. **Doctor Visit Sheet (`web/src/doctorSheet.ts`, `DoctorVisitSheet.tsx`)**:
   - One-page clinical summary modal with `@media print` CSS isolating `#doctor-visit-sheet-printable` for clean PDF/paper output.
   - Includes "Copy as text (WhatsApp)" formatting medicines, text graph paths, sources, tailored doctor questions, date, and localized disclaimer.

8. **Queue G Judge Fixes & WOW Upgrades**:
   - **Arrow direction (Fix #2):** `PathDiagram.tsx`, `db.ts`, and `doctorSheet.ts` now honor `dir: 'in'` and `_REV`, flipping Cytoscape `source`/`target` and rendering `←REL─` in breadcrumbs so incoming relationships read accurately (`Grapefruit juice —INHIBITS→ CYP3A4`, `Sinarest —CONTAINS→ Paracetamol`).
   - **UI & grammar polish (Fix #8):** Switched `Food`/`DrugClass` nodes to `round-rectangle` with `text-max-width: 138px` and `padding: 12px`, added `control-point-step-size: 48` in `GraphExplorer.tsx` for parallel edges, fixed `"Strong inhibition of"` grammar in `db.ts`, and ensured `.cypher-code` scrolls horizontally cleanly.
   - **Under the hood telemetry (WOW 3):** `extractTelemetry()` reads real Relate v1.6.0 `elapsed_ms`, `parse_ms`, `plan_ms`, `execute_ms`, and `relate.plan/v1` operators (`WcojIntersect`, `Expand`, etc.) per clash card.
   - **Apply swap diff (WOW 1):** Clicking "Apply swap" re-runs all queries in Relate WASM and displays an animated before/after clash-count banner with 1-click Undo.
   - **In-browser Caregiver Assistant + Shareable Hash + Cypher Export (WOW 2):** `caregiverAsk.ts` ports `agent/ask.py`'s offline intent parser to TypeScript over the same WASM queries (including transactional `recordPersonTakes`), alongside `#cabinet=...&foods=...` URL sharing and `.cypher` household download.
   - **Web Worker + OPFS persistence + Safety Options (Rival Item 5):** `relateOpfs.worker.ts` opens `RelateDb.open('opfs://medclash', false, null, { maxTraversalDepth: 6, logicalGraphSizeLimit: 64 MiB })` with graceful in-memory fallback, plus `blocked_escape` 5th clash rule wired automatically when `queries/blocked_escape.cypher` lands.
