# MedClash Web (`web/`) Decisions Log

1. **Stack**: Vite 6 + React 19 + TypeScript (strict) + `@relate/relate-wasm` 1.6.0 + `cytoscape` + `lucide-react` + `vitest`.
   - Chosen for fast builds, strict type safety, zero runtime backend, and clean component structure for interactive Cytoscape path diagrams.
2. **Build-time data & query loading (Vite virtual module `virtual:medclash-assets`)**:
   - A custom Vite plugin checks `../data/export/medclash.cypher`, `../data/export/stats.json`, `../queries/*.cypher`, and `../queries/trigram_examples.json` at build/dev/test time.
   - When exported assets are absent, the plugin falls back seamlessly to `web/src/fixture.cypher` and `web/src/fallbackQueries.ts` (matching the schema in `docs/ARCHITECTURE.md`).
   - Whenever `data/export/medclash.cypher` and `queries/*.cypher` are present, the build automatically loads the real `.cypher` export and shared query files.
3. **Trigram vector hash**:
   - Pure TypeScript MD5 implementation (zero external crypto dep, works identically in browser & Node) matching Python `hashlib.md5(trigram.encode('utf-8'))` mod 64, 64-dim L2-normalised float32 vector.
   - Verified directly against `queries/trigram_examples.json`.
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

9. **Round 5 — First 10 Seconds, Accessibility (WCAG 2.2 AA), Performance (Lighthouse Mobile), and WhatsApp PNG Share Card**:
   - **Hero & 3-step Guided Tour (`GuidedTour.tsx`, `App.tsx`, `i18n.ts`):** Added a high-contrast hero banner featuring the verbatim tagline *"Runs 100% in your browser on Relate (WebAssembly). No account, no server."* and a non-blocking 3-step *"Try the demo"* guided tour (`Grandpa → see clash → Apply swap`) that runs on first visit, can be skipped (`localStorage`), and can be relaunched anytime.
   - **WhatsApp PNG Share Card (`shareCard.ts`, `ShareCardModal.tsx`):** *"Share result"* renders a crisp 1080px-wide PNG summary card directly in the browser via HTML5 `<canvas>` containing the household member, medicines, major/moderate/swap counts, graph paths, and the mandatory medical disclaimer, with Download PNG, Copy PNG, and Web Share API support.
   - **Accessibility (`tests/a11y.mjs`, `styles.css`):** Added Playwright + `@axe-core/playwright` (`wcag2a`/`wcag2aa`/`wcag21aa`/`wcag22aa`) across all 6 main views (Checker + Tour, Graph Explorer, Share Result modal, Doctor Visit Sheet, Strip Scanner, Caregiver Assistant) and wired it directly into `npm test`. Fixed color-contrast ratios (`--text-muted: #475569`, `.person-age`, `.crumb-label`), separated toolbar buttons from `role="tablist"`, added `aria-label` on file/chat inputs, added a skip-to-content link, `:focus-visible` outlines, Escape-to-close on all modals, and `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation on tablists. Result: **0 serious/critical axe violations** across all views.
   - **Performance & Lazy Loading (`relateEngine.worker.ts`, `workerClient.ts`, `PathDiagram.tsx`, `GraphExplorer.tsx`, `ocr.ts`):**
     - Moved the entire Relate WASM graph engine (`bootBrowserDb`, `checkCabinet`, `searchBrands`, `getCabinetSubgraph`, `askCaregiver`) into a dedicated Web Worker (`relateEngine.worker.ts`) and moved `GRAPH_CYPHER` into `relateOpfs.worker.ts` so the main UI thread never blocks on WASM compilation or Cypher execution.
     - Deferred `CREATE VECTOR INDEX` / `CREATE FULLTEXT INDEX` until first search, used `EXPORT_STATS` at boot, and used `React.startTransition` for hydration.
     - Lazy-loaded `tesseract.js` (`15.83 kB` chunk, on demand in `ocr.ts`) and `cytoscape` (`451.14 kB` chunk, on demand in `React.lazy(() => import('./components/GraphExplorer'))`), while rendering static clash-card path diagrams as crisp zero-overhead SVG.
     - Removed render-blocking Google Fonts `<link>` in `index.html`.
     - **First-load bundle size (with `manualChunks` in `vite.config.ts`, 0 `> 500 kB` warnings):** `index.js` **102.78 kB** (**29.01 kB gzipped**), `react-vendor.js` **223.05 kB** (**69.17 kB gzipped**), `lucide.js` **18.36 kB** (**4.08 kB gzipped**), `index.css` **38.83 kB** (**7.31 kB gzipped**); `cytoscape` (**451.14 kB**) and `tesseract.js` (**15.83 kB**) are 100% lazy-loaded.
     - **Lighthouse (mobile, 390×844, simulated slow 4G & 4x CPU throttle via `npm run audit:lighthouse`):**
       - **Performance: 95 / 100** (FCP `0.8 s`, LCP `0.8 s`, TBT `260 ms`, CLS `0`, Speed Index `1.0 s`)
       - **Accessibility: 100 / 100**
