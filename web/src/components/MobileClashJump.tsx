// Mobile-only pill that jumps to the first clash card.
import { ShieldAlert } from 'lucide-react';
import type { UiStrings } from '../i18n';

export function MobileClashJump({ t, clashCount }: { t: UiStrings; clashCount: number }) {
  return (
    <nav aria-label="Jump to first clash">
      <a href="#first-clash-card" className="mobile-clash-jump-pill" data-testid="mobile-clash-jump-pill">
        <ShieldAlert size={14} aria-hidden="true" />
        <span>{t.mobileClashesJump(clashCount)}</span>
      </a>
    </nav>
  );
}
