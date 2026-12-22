// Hero strip: headline, tagline, the headline benchmark result and the "Try 3-step demo" button.
import { Play } from 'lucide-react';
import type { UiStrings } from '../i18n';

const RESULTS_URL = 'https://github.com/4akhilch-cmd/medclash/blob/main/eval/LLM-BASELINE.md';

interface HeroStripProps {
  t: UiStrings;
  showDemoButton: boolean;
  onStartTour: () => void;
  /** True once the recorded benchmark has loaded; the pill then opens the comparison instead of linking out. */
  hasBenchmark?: boolean;
  benchmarkScore?: string;
  compareOpen?: boolean;
  onToggleCompare?: () => void;
}

function ProofContent({ score, detail }: { score: string; detail: string }) {
  return (
    <>
      <strong className="hero-proof-score">{score}</strong>
      <span className="hero-proof-detail">{detail}</span>
    </>
  );
}

function HeroProof({ t, hasBenchmark, benchmarkScore, compareOpen, onToggleCompare }: Omit<HeroStripProps, 'showDemoButton' | 'onStartTour'>) {
  const score = benchmarkScore ?? t.heroProofScore;
  if (hasBenchmark && onToggleCompare) {
    return (
      <button
        type="button"
        className="hero-proof"
        data-testid="ai-vs-graph-btn"
        aria-expanded={Boolean(compareOpen)}
        onClick={onToggleCompare}
      >
        <ProofContent score={score} detail={t.heroProofDetail} />
      </button>
    );
  }
  return (
    <a className="hero-proof" data-testid="hero-proof" href={RESULTS_URL} target="_blank" rel="noopener noreferrer">
      <ProofContent score={score} detail={t.heroProofDetail} />
    </a>
  );
}

export function HeroStrip({ t, showDemoButton, onStartTour, ...proof }: HeroStripProps) {
  return (
    <section className="hero-strip" aria-label="Introduction">
      <div className="hero-inner">
        <div className="hero-copy">
          <h1 className="hero-headline" data-testid="hero-headline">{t.heroHeadline}</h1>
          <p className="hero-tagline" data-testid="hero-tagline">
            {t.heroTagline}
          </p>
        </div>
        <div className="hero-actions">
          <HeroProof t={t} {...proof} />
          {showDemoButton && (
            <button type="button" className="hero-demo-btn" data-testid="try-demo-btn" onClick={onStartTour}>
              <Play size={14} aria-hidden="true" />
              <span>{t.tryDemoBtn}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
