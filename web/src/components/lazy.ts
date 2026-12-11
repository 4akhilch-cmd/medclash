// Lazy-loaded heavy UI (OCR scanner, caregiver drawer, Cypher playground) and an idle-time preloader.
import { lazy } from 'react';

const loadStripScanner = () => import('./StripScanner').then((m) => ({ default: m.StripScanner }));
const loadCaregiverAskDrawer = () =>
  import('./CaregiverAskDrawer').then((m) => ({ default: m.CaregiverAskDrawer }));
const loadCypherPlaygroundDrawer = () =>
  import('./CypherPlaygroundDrawer').then((m) => ({ default: m.CypherPlaygroundDrawer }));

export const LazyStripScanner = lazy(loadStripScanner);
export const LazyCaregiverAskDrawer = lazy(loadCaregiverAskDrawer);
export const LazyCypherPlaygroundDrawer = lazy(loadCypherPlaygroundDrawer);

/** Fetches the lazy chunks once the engine is up and the browser is idle (never blocks boot). */
export function preloadHeavyUi(): void {
  const run = () => {
    void loadCaregiverAskDrawer();
    void loadCypherPlaygroundDrawer();
    void loadStripScanner();
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
  else window.setTimeout(run, 2000);
}
