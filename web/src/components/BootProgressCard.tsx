// Honest first-load story card: shows the default cabinet names, live download progress bar, and real boot steps.
import { Check, Circle } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import {
  computeBootPercent,
  getBootPreview,
  type BootPreview,
  type BootProgress,
  type BootStage,
} from '../bootPreview';
import type { Lang } from '../i18n';
import { BOOT_PROGRESS_STRINGS, type BootProgressStrings } from '../i18n/bootProgress';
import type { CountryCode } from '../types';

interface BootProgressCardProps {
  readonly country: CountryCode;
  readonly lang: Lang;
  readonly stage: BootStage;
  readonly progress?: BootProgress;
}

const STAGES: readonly BootStage[] = ['wasm', 'data', 'check'];
const SLOW_AFTER_MS = 12_000;

function questionFor(preview: BootPreview, s: BootProgressStrings): string {
  if (preview.isCustomLink) return s.linkQuestion;
  if (preview.pairNames) return s.pairQuestion(preview.pairNames[0], preview.pairNames[1]);
  return s.personQuestion(preview.activePerson);
}

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

function progressLabel(stage: BootStage, progress: BootProgress | undefined, s: BootProgressStrings): string {
  if (stage === 'wasm' && progress && progress.totalBytes > 0) {
    return s.downloading(formatMb(progress.loadedBytes), formatMb(progress.totalBytes));
  }
  return s.steps[stage];
}

function StepIcon({ state }: { state: 'done' | 'active' | 'pending' }) {
  if (state === 'done') return <Check size={16} weight="duotone" className="boot-step-icon is-done" aria-hidden="true" />;
  if (state === 'active') return <span className="boot-spinner" aria-hidden="true" />;
  return <Circle size={14} weight="duotone" className="boot-step-icon is-pending" aria-hidden="true" />;
}

function ProgressBar({
  stage,
  progress,
  s,
}: {
  stage: BootStage;
  progress?: BootProgress;
  s: BootProgressStrings;
}) {
  const percent = progress ? progress.percent : computeBootPercent(stage, 0, 0);
  return (
    <div className="boot-bar-wrap" data-testid="boot-progress-bar">
      <div className="boot-bar-head">
        <span className="boot-bar-label">{progressLabel(stage, progress, s)}</span>
        <span className="boot-bar-pct tnum" data-testid="boot-progress-pct">
          {percent}%
        </span>
      </div>
      <div
        className="boot-bar-track"
        role="progressbar"
        aria-label={s.stepsLabel}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="boot-bar-fill" style={{ width: `${Math.max(percent, 2)}%` }} />
      </div>
    </div>
  );
}

function SlowNotice({ s }: { s: BootProgressStrings }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <p className="boot-slow" data-testid="boot-slow">
      <span>{s.slowNote}</span>
      <button type="button" className="mc-btn mc-btn-secondary" onClick={() => window.location.reload()}>
        {s.reload}
      </button>
    </p>
  );
}

export function BootProgressCard({ country, lang, stage, progress }: BootProgressCardProps) {
  const s = BOOT_PROGRESS_STRINGS[lang];
  const preview = getBootPreview(country);
  const currentIdx = STAGES.indexOf(stage);

  return (
    <section
      className="mc-state-card boot-progress-card"
      role="status"
      aria-live="polite"
      data-testid="boot-progress-card"
      data-boot-stage={stage}
    >
      <span className="boot-eyebrow">{s.eyebrow}</span>
      <h1 className="mc-state-heading boot-question" data-testid="boot-question">
        {questionFor(preview, s)}
      </h1>

      {preview.brandNames.length > 0 && (
        <ul className="boot-med-list" aria-label={s.cabinetLabel}>
          {preview.brandNames.map((name) => (
            <li key={name} className="boot-med-pill">
              {name}
            </li>
          ))}
        </ul>
      )}

      <ProgressBar stage={stage} progress={progress} s={s} />

      <ol className="boot-steps" aria-label={s.stepsLabel}>
        {STAGES.map((key, idx) => {
          const state = idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'pending';
          const statusWord = state === 'done' ? s.stepDone : state === 'active' ? s.stepWorking : s.stepWaiting;
          return (
            <li key={key} className={`boot-step is-${state}`} data-step={key} data-state={state}>
              <StepIcon state={state} />
              <span>{s.steps[key]}</span>
              <span className="sr-only"> ({statusWord})</span>
            </li>
          );
        })}
      </ol>

      <SlowNotice s={s} />
      <p className="boot-honest-note">{s.honestNote}</p>
    </section>
  );
}
