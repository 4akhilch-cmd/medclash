// Honest first-load story card: shows the default cabinet names, question being checked, and real progress steps.
// Never displays a result, clash count, or "no clash" before the real check completes.
import { Check, Circle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getBootPreview, type BootPreview, type BootStage } from '../bootPreview';
import type { Lang } from '../i18n';
import { BOOT_PROGRESS_STRINGS, type BootProgressStrings } from '../i18n/bootProgress';
import type { CountryCode } from '../types';
import '../styles/boot-progress.css';

interface BootProgressCardProps {
  readonly country: CountryCode;
  readonly lang: Lang;
  readonly stage: BootStage;
}

const STAGES: readonly BootStage[] = ['wasm', 'data', 'check'];

function questionFor(preview: BootPreview, s: BootProgressStrings): string {
  if (preview.isCustomLink) return s.linkQuestion;
  if (preview.pairNames) return s.pairQuestion(preview.pairNames[0], preview.pairNames[1]);
  return s.personQuestion(preview.activePerson);
}

function StepIcon({ state }: { state: 'done' | 'active' | 'pending' }) {
  if (state === 'done') return <Check size={15} className="boot-step-icon is-done" aria-hidden="true" />;
  if (state === 'active') return <span className="boot-spinner" aria-hidden="true" />;
  return <Circle size={13} className="boot-step-icon is-pending" aria-hidden="true" />;
}

/** After this long, offer a way out instead of an endless wait. */
const SLOW_AFTER_MS = 12_000;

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
      <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>
        {s.reload}
      </button>
    </p>
  );
}

export function BootProgressCard({ country, lang, stage }: BootProgressCardProps) {
  const s = BOOT_PROGRESS_STRINGS[lang];
  const preview = getBootPreview(country);
  const currentIdx = STAGES.indexOf(stage);

  return (
    <section
      className="boot-progress-card"
      role="status"
      aria-live="polite"
      data-testid="boot-progress-card"
      data-boot-stage={stage}
    >
      <span className="boot-eyebrow">{s.eyebrow}</span>
      <h2 className="boot-question" data-testid="boot-question">
        {questionFor(preview, s)}
      </h2>

      {preview.brandNames.length > 0 && (
        <ul className="boot-med-list" aria-label={s.cabinetLabel}>
          {preview.brandNames.map((name) => (
            <li key={name} className="boot-med-pill">
              {name}
            </li>
          ))}
        </ul>
      )}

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
