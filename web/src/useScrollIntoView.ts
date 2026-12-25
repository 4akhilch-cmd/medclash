// A panel that opens below the fold is read as a dead click, so bring it into view once.
import { useEffect, useRef } from 'react';

export function useScrollIntoView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: motion ? 'auto' : 'smooth', block: 'start' });
  }, []);
  return ref;
}
