// Lower Warnings strip: one-line promise, AI + graph score pill, guided tour & sample case buttons, and quiet food/question links.
import { ChartBar, ClipboardText, Compass, Play } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { Lang, UiStrings } from '../i18n';
import { NOTE_AI_STRINGS } from '../i18n/noteAi';
import { SHELF_TEST_STRINGS } from '../i18n/shelfTest';
import { SPOTLIGHT_TOUR_STRINGS } from '../i18n/spotlightTour';

const RESULTS_URL = 'https://github.com/4akhilch-cmd/medclash/blob/main/eval/LLM-BASELINE.md';

interface HeroStripProps {
  t: UiStrings;
  lang?: Lang;
  showDemoButton: boolean;
  hidePromoted?: boolean;
  onStartTour: () => void;
  onStartSpotlightTour?: () => void;
  onTryNote?: () => void;
  compareOpen?: boolean;
  onToggleCompare?: () => void;
  quietLinks?: ReactNode;
}

function HeroProof({
  lang = 'en',
  compareOpen,
  onToggleCompare,
}: Omit<HeroStripProps, 't' | 'showDemoButton' | 'hidePromoted' | 'onStartTour' | 'onStartSpotlightTour' | 'onTryNote' | 'quietLinks'>) {
  const content = (
    <>
      <ChartBar size={16} weight="duotone" aria-hidden="true" />
      <span className="mc-proof-score">{SHELF_TEST_STRINGS[lang].chip}</span>
    </>
  );
  if (onToggleCompare) {
    return (
      <button
        type="button"
        className={`mc-intro-pill${compareOpen ? ' is-active' : ''}`}
        data-testid="ai-vs-graph-btn"
        aria-expanded={Boolean(compareOpen)}
        onClick={onToggleCompare}
      >
        {content}
      </button>
    );
  }
  return (
    <a
      className="mc-intro-pill"
      data-testid="hero-proof"
      href={RESULTS_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  );
}

export function HeroStrip({
  t,
  showDemoButton,
  hidePromoted = false,
  onStartTour,
  onStartSpotlightTour,
  onTryNote,
  quietLinks,
  ...proof
}: HeroStripProps) {
  const lang = proof.lang ?? 'en';
  return (
    <section className="mc-intro-strip" aria-label="Introduction">
      <div className="mc-intro-main">
        <p className="mc-intro-copy">
          <strong className="mc-intro-headline" data-testid="hero-headline">
            {t.heroHeadline}
          </strong>{' '}
          <span className="mc-intro-tagline" data-testid="hero-tagline">
            {t.heroTagline}
          </span>
        </p>
        <div className="mc-intro-actions">
          {!hidePromoted && onTryNote && (
            <button type="button" className="mc-intro-demo" data-testid="try-note-btn" onClick={onTryNote}>
              <ClipboardText size={15} weight="duotone" aria-hidden="true" />
              <span>{NOTE_AI_STRINGS[lang].tryChip}</span>
            </button>
          )}
          {!hidePromoted && <HeroProof {...proof} />}
          {onStartSpotlightTour && (
            <button
              type="button"
              className="mc-intro-demo"
              data-testid="spotlight-tour-btn"
              onClick={onStartSpotlightTour}
            >
              <Compass size={15} weight="duotone" aria-hidden="true" />
              <span>{SPOTLIGHT_TOUR_STRINGS[lang].buttonLabel}</span>
            </button>
          )}
          {showDemoButton && (
            <button
              type="button"
              className="mc-intro-demo"
              data-testid="try-demo-btn"
              onClick={onStartTour}
            >
              <Play size={15} weight="duotone" aria-hidden="true" />
              <span>{t.tryDemoBtn}</span>
            </button>
          )}
        </div>
      </div>
      {quietLinks && <div className="mc-intro-quiet">{quietLinks}</div>}
    </section>
  );
}
