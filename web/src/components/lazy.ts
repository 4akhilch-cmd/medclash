// Lazy-loaded heavy UI (OCR scanner, caregiver drawer, Cypher playground) and an idle-time preloader.
import { lazy } from 'react';

const loadStripScanner = () => import('./StripScanner').then((m) => ({ default: m.StripScanner }));
const loadCaregiverAskDrawer = () =>
  import('./CaregiverAskDrawer').then((m) => ({ default: m.CaregiverAskDrawer }));
const loadCypherPlaygroundDrawer = () =>
  import('./CypherPlaygroundDrawer').then((m) => ({ default: m.CypherPlaygroundDrawer }));

const loadGraphExplorer = () => import('./GraphExplorer');
const loadTimetableView = () => import('./TimetableView').then((m) => ({ default: m.TimetableView }));
const loadWhyGraphCompare = () => import('./WhyGraphCompare').then((m) => ({ default: m.WhyGraphCompare }));

export const GraphExplorer = lazy(loadGraphExplorer);
export const TimetableView = lazy(loadTimetableView);
export const WhyGraphCompare = lazy(loadWhyGraphCompare);
export const LazyStripScanner = lazy(loadStripScanner);
export const LazyCaregiverAskDrawer = lazy(loadCaregiverAskDrawer);
export const LazyCypherPlaygroundDrawer = lazy(loadCypherPlaygroundDrawer);

/** Fetches the lazy chunks once the engine is up and the browser is idle (never blocks boot). */
export function preloadHeavyUi(): void {
  const run = () => {
    // The tabs come first, so they open even if the connection drops right after the first screen.
    for (const load of [loadTimetableView, loadGraphExplorer, loadWhyGraphCompare, loadCaregiverAskDrawer, loadCypherPlaygroundDrawer, loadStripScanner]) {
      load().catch(() => undefined); // Tried again when the person opens that part.
    }
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
  else window.setTimeout(run, 2000);
}
