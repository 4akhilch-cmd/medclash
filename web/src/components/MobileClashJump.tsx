// Mobile-only bottom bar that jumps to the first clash card, hidden once that card is on screen.
import { ArrowDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UiStrings } from '../i18n';

/** The card counts as reached when its top is in the upper two thirds of the screen, or above it. */
const REACHED_AT = 0.65;

function useFirstCardReached(clashCount: number): boolean {
  const [reached, setReached] = useState(false);
  useEffect(() => {
    const card = document.getElementById('first-clash-card');
    if (!card) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setReached(entry.boundingClientRect.top < window.innerHeight * REACHED_AT);
      },
      { rootMargin: `0px 0px -${Math.round((1 - REACHED_AT) * 100)}% 0px` }
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, [clashCount]);
  return reached;
}

export function MobileClashJump({ t, clashCount }: { t: UiStrings; clashCount: number }) {
  const reached = useFirstCardReached(clashCount);
  if (reached) return null;
  return (
    <nav className="mobile-clash-bar" aria-label={t.tabClashPaths}>
      <a href="#first-clash-card" className="mobile-clash-jump-pill" data-testid="mobile-clash-jump-pill">
        {t.mobileClashesJump(clashCount)}
        <ArrowDown size={16} aria-hidden="true" />
      </a>
    </nav>
  );
}
