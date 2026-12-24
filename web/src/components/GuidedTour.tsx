// 30-second sample case walkthrough card: double dose -> AI vs graph -> visible path -> what could not be checked.
import { CheckCircle, Graph, Play, Question, Sparkle, X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import type { Lang } from '../i18n';
import { SAMPLE_TOUR_STRINGS, type SampleTourStrings } from '../i18n/sampleTour';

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
  onJumpUnchecked?: () => void;
  onSkip: () => void;
  onFinish: () => void;
  onSetStep: (step: TourStep) => void;
}

const STEP_LIST: { id: TourStep; num: number; key: 'step1Short' | 'step2Short' | 'step3Short' | 'step4Short' }[] = [
  { id: 1, num: 1, key: 'step1Short' },
  { id: 2, num: 2, key: 'step2Short' },
  { id: 3, num: 3, key: 'step3Short' },
  { id: 'done', num: 4, key: 'step4Short' },
];

function TourStepper({
  step,
  ready,
  s,
  onSetStep,
}: {
  step: TourStep;
  ready: boolean;
  s: SampleTourStrings;
  onSetStep: (step: TourStep) => void;
}) {
  const currentNum = step === 'done' ? 4 : step;
  return (
    <ol className="tour-stepper" aria-label={s.ariaLabel}>
      {STEP_LIST.map((item) => {
        const isDone = currentNum > item.num;
        const isCurrent = step === item.id;
        return (
          <li
            key={String(item.id)}
            className={`tour-step-chip ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <button type="button" className="tour-step-btn" onClick={() => onSetStep(item.id)} disabled={!ready}>
              <span className="tour-step-num" aria-hidden="true">
                {isDone ? <CheckCircle size={14} weight="duotone" /> : item.num}
              </span>
              <span>{s[item.key]}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepAction({
  title,
  desc,
  cta,
  testId,
  disabled,
  icon,
  onClick,
}: {
  title: string;
  desc: string;
  cta: string;
  testId: string;
  disabled: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <>
      <div className="tour-copy">
        <h2 className="tour-heading">{title}</h2>
        <p className="tour-desc">{desc}</p>
      </div>
      <button type="button" className="tour-cta-btn" data-testid={testId} disabled={disabled} onClick={onClick}>
        {icon}
        <span>{cta}</span>
      </button>
    </>
  );
}

function StepDone({ p, s }: { p: GuidedTourProps; s: SampleTourStrings }) {
  return (
    <>
      <div className="tour-copy">
        <h2 className="tour-heading">{s.step4Title}</h2>
        <p className="tour-desc">{s.step4Desc}</p>
      </div>
      <div className="tour-done-actions">
        {p.onJumpUnchecked && (
          <button
            type="button"
            className="tour-skip-btn"
            data-testid="tour-jump-unchecked-btn"
            onClick={p.onJumpUnchecked}
          >
            <Question size={16} weight="duotone" aria-hidden="true" />
            <span>{s.step4JumpUnchecked}</span>
          </button>
        )}
        <button type="button" className="tour-cta-btn tour-cta-done" data-testid="tour-done-btn" onClick={p.onFinish}>
          <CheckCircle size={16} weight="duotone" aria-hidden="true" />
          <span>{s.step4DoneCta}</span>
        </button>
      </div>
    </>
  );
}

function TourBody(p: GuidedTourProps & { s: SampleTourStrings }) {
  const { step, ready, hasGrandpa, clashCount, s } = p;
  if (step === 1) {
    return (
      <StepAction
        title={s.step1Title}
        desc={s.step1Desc}
        cta={ready ? s.step1Cta : s.loadingEngine}
        testId="tour-step-1-cta"
        disabled={!ready || !hasGrandpa}
        icon={<Play size={16} weight="duotone" aria-hidden="true" />}
        onClick={p.onStep1SelectGrandpa}
      />
    );
  }
  if (step === 2) {
    return (
      <StepAction
        title={s.step2Title(clashCount)}
        desc={s.step2Desc}
        cta={s.step2Cta}
        testId="tour-step-2-cta"
        disabled={!ready || clashCount === 0}
        icon={<Sparkle size={16} weight="duotone" aria-hidden="true" />}
        onClick={p.onStep2InspectClash}
      />
    );
  }
  if (step === 3) {
    return (
      <StepAction
        title={s.step3Title}
        desc={s.step3Desc}
        cta={s.step3Cta}
        testId="tour-step-3-cta"
        disabled={!ready}
        icon={<Graph size={16} weight="duotone" aria-hidden="true" />}
        onClick={p.onStep3ApplySwap}
      />
    );
  }
  return <StepDone p={p} s={s} />;
}

export function GuidedTour(props: GuidedTourProps) {
  const { open, step, ready, lang, onSkip, onSetStep } = props;
  const s = SAMPLE_TOUR_STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onSkip]);

  if (!open) return null;

  return (
    <section className="guided-tour-card" aria-label={s.ariaLabel} data-testid="guided-tour">
      <div className="tour-top-row">
        <div className="tour-badge-group">
          <span className="tour-pill">
            <Sparkle size={15} weight="duotone" aria-hidden="true" />
            {s.badge}
          </span>
          <TourStepper step={step} ready={ready} s={s} onSetStep={onSetStep} />
        </div>

        <button type="button" className="tour-skip-btn" data-testid="tour-skip-btn" onClick={onSkip}>
          <span>{s.exitBtn}</span>
          <X size={15} weight="duotone" aria-hidden="true" />
        </button>
      </div>

      <div className="tour-body-row">
        <TourBody {...props} s={s} />
      </div>
    </section>
  );
}
