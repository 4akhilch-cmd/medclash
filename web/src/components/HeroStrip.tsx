// Lower Warnings strip: one-line promise, AI + graph score pill, 3-step demo button, and quiet food/question links.
import { ChartBar, ClipboardText, Play } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { Lang, UiStrings } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { NOTE_AI_STRINGS } from '../i18n/noteAi';

const RESULTS_URL = 'https://github.com/4akhilch-cmd/medclash/blob/main/eval/LLM-BASELINE.md';

interface HeroStripProps {
  t: UiStrings;
  lang?: Lang;
  showDemoButton: boolean;
  onStartTour: () => void;
  onTryNote?: () => void;
  hasBenchmark?: boolean;
  benchmarkScore?: string;
  compareOpen?: boolean;
  onToggleCompare?: () => void;
  quietLinks?: ReactNode;
}

function HeroProof({
  t,
  lang = 'en',
  hasBenchmark,
  benchmarkScore,
  compareOpen,
  onToggleCompare,
}: Omit<HeroStripProps, 'showDemoButton' | 'onStartTour' | 'onTryNote' | 'quietLinks'>) {
  const score = benchmarkScore ?? t.heroProofScore;
  const label = LOOK_STRINGS[lang].proofScoreLabel(score);
  const content = (
    <>
      <ChartBar size={16} weight="duotone" aria-hidden="true" />
      <span className="mc-proof-score">{label}</span>
      <span className="sr-only"> — {t.heroProofDetail}</span>
    </>
  );
  if (hasBenchmark && onToggleCompare) {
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

export function HeroStrip({ t, showDemoButton, onStartTour, onTryNote, quietLinks, ...proof }: HeroStripProps) {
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
          {onTryNote && (
            <button type="button" className="mc-intro-demo" data-testid="try-note-btn" onClick={onTryNote}>
              <ClipboardText size={15} weight="duotone" aria-hidden="true" />
              <span>{NOTE_AI_STRINGS[proof.lang ?? 'en'].tryChip}</span>
            </button>
          )}
          <HeroProof t={t} {...proof} />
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
