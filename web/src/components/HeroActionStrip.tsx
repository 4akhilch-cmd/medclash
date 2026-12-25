// Two-card action strip under the hero clash card's buttons: measured AI-vs-graph proof and discharge note check.
import { ChartBar, ClipboardText } from '@phosphor-icons/react';
import type { Lang } from '../i18n';
import { NOTE_AI_STRINGS } from '../i18n/noteAi';
import { SHELF_TEST_STRINGS } from '../i18n/shelfTest';

export interface HeroActionStripProps {
  lang: Lang;
  compareOpen?: boolean;
  onToggleCompare?: () => void;
  onTryNote?: () => void;
}

export function HeroActionStrip({ lang, compareOpen, onToggleCompare, onTryNote }: HeroActionStripProps) {
  if (!onToggleCompare && !onTryNote) return null;
  const st = SHELF_TEST_STRINGS[lang];
  const na = NOTE_AI_STRINGS[lang];
  return (
    <div className="mc-hero-action-strip" data-testid="hero-action-strip">
      {onToggleCompare && (
        <button
          type="button"
          className={`mc-action-card mc-action-card-proof${compareOpen ? ' is-active' : ''}`}
          data-testid="ai-vs-graph-btn"
          aria-expanded={Boolean(compareOpen)}
          onClick={onToggleCompare}
        >
          <span className="mc-action-card-head">
            <ChartBar size={15} weight="duotone" className="mc-action-card-icon" aria-hidden="true" />
            <strong className="mc-action-card-title">{st.promoTitle}</strong>
          </span>
          <span className="mc-action-card-sub tnum">{st.promoSub}</span>
        </button>
      )}
      {onTryNote && (
        <button
          type="button"
          className="mc-action-card mc-action-card-note"
          data-testid="hero-try-note-btn"
          onClick={onTryNote}
        >
          <span className="mc-action-card-head">
            <ClipboardText size={15} weight="duotone" className="mc-action-card-icon" aria-hidden="true" />
            <strong className="mc-action-card-title">{na.promoTitle}</strong>
          </span>
          <span className="mc-action-card-sub">{na.promoSub}</span>
        </button>
      )}
    </div>
  );
}
