// Hero strip with the headline, tagline and the "Try 3-step demo" button.
import { Play } from 'lucide-react';
import type { UiStrings } from '../i18n';

interface HeroStripProps {
  t: UiStrings;
  showDemoButton: boolean;
  onStartTour: () => void;
}

export function HeroStrip({ t, showDemoButton, onStartTour }: HeroStripProps) {
  return (
    <section className="hero-strip" aria-label="Introduction">
      <div className="hero-inner">
        <div className="hero-copy">
          <h1 className="hero-headline" data-testid="hero-headline">{t.heroHeadline}</h1>
          <p className="hero-tagline" data-testid="hero-tagline">
            {t.heroTagline}
          </p>
        </div>
        {showDemoButton && (
          <button type="button" className="hero-demo-btn" data-testid="try-demo-btn" onClick={onStartTour}>
            <Play size={14} aria-hidden="true" />
            <span>{t.tryDemoBtn}</span>
          </button>
        )}
      </div>
    </section>
  );
}
