// Signals that the first check is on screen, so heavy background work does not slow down the first visit.
const EVENT = 'medclash:first-result';
/** Offline support must still install when the first result never arrives. */
const FALLBACK_MS = 20_000;

let ready = false;

export function markFirstResultReady(): void {
  if (ready) return;
  ready = true;
  window.dispatchEvent(new Event(EVENT));
}

export function whenFirstResultReady(run: () => void): void {
  if (ready) {
    run();
    return;
  }
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    window.clearTimeout(timer);
    window.removeEventListener(EVENT, start);
    run();
  };
  const timer = window.setTimeout(start, FALLBACK_MS);
  window.addEventListener(EVENT, start);
}
