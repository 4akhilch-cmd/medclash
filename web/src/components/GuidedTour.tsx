import { useEffect } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  GitBranch,
  Play,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { STRINGS, type Lang } from '../i18n';

export type TourStep = 1 | 2 | 3 | 'done';

export const TOUR_STORAGE_KEY = 'medclash_tour_done';

export interface GuidedTourProps {
  open: boolean;
  step: TourStep;
  ready: boolean;
  hasGrandpa: boolean;
  clashCount: number;
  hasSwaps: boolean;
  lang: Lang;
  onStep1SelectGrandpa: () => void;
  onStep2InspectClash: () => void;
  onStep3ApplySwap: () => void;
  onSkip: () => void;
  onFinish: () => void;
  onSetStep: (step: TourStep) => void;
}

/**
 * Non-blocking 3-step "Try the demo" guided tour for first-time visitors:
 *   1. Pick Grandpa's cabinet (loads Person -[:TAKES]-> Brand from Relate)
 *   2. See a multi-hop clash path
 *   3. Apply a verified swap and watch the clash count drop live
 */
export function GuidedTour({
  open,
  step,
  ready,
  hasGrandpa,
  clashCount,
  hasSwaps,
  lang,
  onStep1SelectGrandpa,
  onStep2InspectClash,
  onStep3ApplySwap,
  onSkip,
  onFinish,
  onSetStep,
}: GuidedTourProps) {
  const t = STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onSkip]);

  if (!open) return null;

  const steps: { id: 1 | 2 | 3; label: string; icon: typeof User }[] = [
    { id: 1, label: t.tourStep1Short, icon: User },
    { id: 2, label: t.tourStep2Short, icon: GitBranch },
    { id: 3, label: t.tourStep3Short, icon: ArrowRightLeft },
  ];

  const numericStep = step === 'done' ? 4 : step;

  return (
    <section
      className="guided-tour-card"
      aria-label={t.tourAriaLabel}
      data-testid="guided-tour"
    >
      <div className="tour-top-row">
        <div className="tour-badge-group">
          <span className="tour-pill">
            <Sparkles size={13} aria-hidden="true" />
            {t.tourBadge}
          </span>
          <ol className="tour-stepper" aria-label="Demo steps">
            {steps.map((s) => {
              const isDone = numericStep > s.id;
              const isCurrent = step === s.id;
              return (
                <li
                  key={s.id}
                  className={`tour-step-chip ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <button
                    type="button"
                    className="tour-step-btn"
                    onClick={() => onSetStep(s.id)}
                    disabled={!ready}
                  >
                    <span className="tour-step-num" aria-hidden="true">
                      {isDone ? <CheckCircle2 size={13} /> : s.id}
                    </span>
                    <span>{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <button
          type="button"
          className="tour-skip-btn"
          data-testid="tour-skip-btn"
          onClick={onSkip}
        >
          <span>{step === 'done' ? t.closeBtn : t.tourSkip}</span>
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="tour-body-row">
        {step === 1 && (
          <>
            <div className="tour-copy">
              <h2 className="tour-heading">{t.tourStep1Title}</h2>
              <p className="tour-desc">{t.tourStep1Desc}</p>
            </div>
            <button
              type="button"
              className="tour-cta-btn"
              data-testid="tour-step-1-cta"
              disabled={!ready || !hasGrandpa}
              onClick={onStep1SelectGrandpa}
            >
              <Play size={14} aria-hidden="true" />
              <span>{ready ? t.tourStep1Cta : t.tourLoadingEngine}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="tour-copy">
              <h2 className="tour-heading">{t.tourStep2Title(clashCount)}</h2>
              <p className="tour-desc">{t.tourStep2Desc}</p>
            </div>
            <button
              type="button"
              className="tour-cta-btn"
              data-testid="tour-step-2-cta"
              disabled={!ready || clashCount === 0}
              onClick={onStep2InspectClash}
            >
              <GitBranch size={14} aria-hidden="true" />
              <span>{t.tourStep2Cta}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </>
        )}

        {step === 3 && (
          <>
            <div className="tour-copy">
              <h2 className="tour-heading">{t.tourStep3Title}</h2>
              <p className="tour-desc">{t.tourStep3Desc}</p>
            </div>
            <button
              type="button"
              className="tour-cta-btn"
              data-testid="tour-step-3-cta"
              disabled={!ready || !hasSwaps}
              onClick={onStep3ApplySwap}
            >
              <ArrowRightLeft size={14} aria-hidden="true" />
              <span>{t.tourStep3Cta}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </>
        )}

        {step === 'done' && (
          <>
            <div className="tour-copy">
              <h2 className="tour-heading">{t.tourDoneTitle}</h2>
              <p className="tour-desc">{t.tourDoneDesc}</p>
            </div>
            <button
              type="button"
              className="tour-cta-btn tour-cta-done"
              data-testid="tour-done-btn"
              onClick={onFinish}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>{t.tourDoneCta}</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
