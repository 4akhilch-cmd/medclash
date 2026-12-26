// In-place 6-step guided tour spotlight: non-blocking highlight ring and collision-free caption card.
import { ArrowLeft, ArrowRight, Check, X } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject, type RefObject } from 'react';
import { isQuietDismissKey, SPOTLIGHT_TARGETS } from '../hooks/useSpotlightTour';
import type { Lang } from '../i18n';
import { SPOTLIGHT_TOUR_STRINGS, spotlightStepText, type SpotlightTourStrings } from '../i18n/spotlightTour';
import type { CountryCode } from '../types';
import {
  computeCardStyle,
  EMPTY_LAYOUT,
  isInsideTourCard,
  measureSnapshot,
  NARROW_TOUR_WIDTH,
  narrowBarTop,
  scrollTargetAboveBar,
  type LayoutSnapshot,
} from '../spotlightTourLayout';
import '../look/tour.css';

export interface SpotlightTourProps {
  open: boolean; step: number; total: number; autoDismiss?: boolean; fading?: boolean; lang: Lang;
  country?: CountryCode; activePerson?: string;
  onNext: () => void; onBack: () => void; onSkip: () => void; onDismissQuiet?: () => void;
}

function createSpotlightSync(
  selector: string,
  autoDismiss: boolean,
  cardRef: RefObject<HTMLDivElement | null>,
  scrollGuardRef: MutableRefObject<number>,
  setLayout: (snap: LayoutSnapshot) => void
) {
  let scrolled = false;
  let tries = 0;
  let pollId = 0;
  let rafId = 0;
  const refresh = () => {
    const hit = measureSnapshot(selector, cardRef.current);
    setLayout(hit ? hit.snap : { rect: null, cardStyle: computeCardStyle(null, cardRef.current), ringStyle: null });
  };
  const onMove = () => { cancelAnimationFrame(rafId); rafId = requestAnimationFrame(refresh); };
  const sync = () => {
    const hit = measureSnapshot(selector, cardRef.current);
    if (hit) {
      const narrow = window.innerWidth <= NARROW_TOUR_WIDTH;
      if (!scrolled && (!autoDismiss || narrow)) {
        scrolled = true;
        const barTop = narrow ? narrowBarTop(cardRef.current) : window.innerHeight;
        if (scrollTargetAboveBar(hit.el, narrow, barTop)) scrollGuardRef.current = performance.now() + 750;
      }
      refresh();
    } else if (tries < 35) {
      tries += 1;
      pollId = window.setTimeout(sync, 80);
    } else refresh();
  };
  return {
    start: () => { rafId = requestAnimationFrame(sync); },
    onMove,
    stop: () => { cancelAnimationFrame(rafId); window.clearTimeout(pollId); },
  };
}

function useSpotlightLayout(
  open: boolean,
  step: number,
  autoDismiss: boolean,
  cardRef: RefObject<HTMLDivElement | null>,
  scrollGuardRef: MutableRefObject<number>
): LayoutSnapshot {
  const [layout, setLayout] = useState<LayoutSnapshot>(EMPTY_LAYOUT);

  useEffect(() => {
    if (!open) return;
    const ctrl = createSpotlightSync(SPOTLIGHT_TARGETS[step] ?? '', autoDismiss, cardRef, scrollGuardRef, setLayout);
    ctrl.start();
    window.addEventListener('scroll', ctrl.onMove, { capture: true, passive: true });
    window.addEventListener('resize', ctrl.onMove);
    const obs = new MutationObserver(ctrl.onMove);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => {
      ctrl.stop();
      window.removeEventListener('scroll', ctrl.onMove, { capture: true });
      window.removeEventListener('resize', ctrl.onMove);
      obs.disconnect();
    };
  }, [open, step, autoDismiss, cardRef, scrollGuardRef]);

  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const hit = measureSnapshot(SPOTLIGHT_TARGETS[step] ?? '', cardRef.current);
    if (hit) setLayout(hit.snap);
  }, [open, step, cardRef]);

  return open ? layout : EMPTY_LAYOUT;
}

function useQuietDismissListeners(
  active: boolean,
  scrollGuardRef: MutableRefObject<number>,
  onDismiss: () => void
): void {
  useEffect(() => {
    if (!active) return;
    const onPointer = (e: Event) => { if (!isInsideTourCard(e.target)) onDismiss(); };
    const onUserScroll = () => onDismiss();
    const onScroll = () => { if (performance.now() > scrollGuardRef.current) onDismiss(); };
    window.addEventListener('pointerdown', onPointer, { capture: true });
    window.addEventListener('click', onPointer, { capture: true });
    window.addEventListener('touchstart', onPointer, { capture: true, passive: true });
    window.addEventListener('wheel', onUserScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointer, { capture: true });
      window.removeEventListener('click', onPointer, { capture: true });
      window.removeEventListener('touchstart', onPointer, { capture: true });
      window.removeEventListener('wheel', onUserScroll);
      window.removeEventListener('scroll', onScroll);
    };
  }, [active, scrollGuardRef, onDismiss]);
}

function useTourKeyboard(
  open: boolean,
  step: number,
  autoDismiss: boolean,
  onNext: () => void,
  onBack: () => void,
  onSkip: () => void,
  onDismissQuiet: () => void
): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); if (autoDismiss) onDismissQuiet(); else onSkip(); return; }
      if (autoDismiss) {
        if (isQuietDismissKey(e.key)) { onDismissQuiet(); return; }
        if (e.key === 'ArrowRight' || (e.key === 'Enter' && !isInsideTourCard(e.target))) { e.preventDefault(); onNext(); }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); onNext(); }
      else if (e.key === 'ArrowLeft' && step > 0) { e.preventDefault(); onBack(); }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, step, autoDismiss, onNext, onBack, onSkip, onDismissQuiet]);
}

function TourCard(p: {
  s: SpotlightTourStrings;
  stepText: string;
  step: number;
  total: number;
  style: CSSProperties;
  cardRef: RefObject<HTMLDivElement | null>;
  nextRef: RefObject<HTMLButtonElement | null>;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  const { s, stepText, step, total, style, cardRef, nextRef, onNext, onBack, onSkip } = p;
  const isLast = step >= total - 1;
  return (
    <div ref={cardRef} className="mc-tour-card" style={style} role="dialog" aria-modal="false" aria-label={s.dialogLabel} data-testid="spotlight-tour-card">
      <div className="mc-tour-head">
        <span className="mc-tour-counter tnum" data-testid="spotlight-tour-counter">{s.stepCounter(step + 1, total)}</span>
        <button type="button" className="mc-tour-skip" data-testid="spotlight-tour-skip" onClick={onSkip}>
          <span>{s.skip}</span>
          <X size={14} weight="bold" aria-hidden="true" />
        </button>
      </div>
      <p className="mc-tour-text" data-testid="spotlight-tour-text">{stepText}</p>
      <div className="mc-tour-actions">
        <button type="button" className="mc-tour-btn" data-testid="spotlight-tour-back" disabled={step === 0} onClick={onBack}>
          <ArrowLeft size={15} weight="bold" aria-hidden="true" />
          <span>{s.back}</span>
        </button>
        <button ref={nextRef} type="button" className="mc-tour-btn mc-tour-btn-next" data-testid="spotlight-tour-next" onClick={onNext}>
          <span>{isLast ? s.done : s.next}</span>
          {isLast ? <Check size={15} weight="bold" aria-hidden="true" /> : <ArrowRight size={15} weight="bold" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export function SpotlightTour({
  open, step, total, autoDismiss = false, fading = false, lang, country, activePerson, onNext, onBack, onSkip, onDismissQuiet,
}: SpotlightTourProps) {
  const s = SPOTLIGHT_TOUR_STRINGS[lang];
  const stepText = spotlightStepText(lang, step, country, activePerson);
  const quietDismiss = onDismissQuiet ?? onSkip;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const scrollGuardRef = useRef(0);
  const layout = useSpotlightLayout(open, step, autoDismiss, cardRef, scrollGuardRef);

  useQuietDismissListeners(open && autoDismiss, scrollGuardRef, quietDismiss);
  useTourKeyboard(open, step, autoDismiss, onNext, onBack, onSkip, quietDismiss);

  useEffect(() => {
    if (!open || autoDismiss) return;
    const id = requestAnimationFrame(() => nextRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [open, step, autoDismiss]);

  if (!open) return null;

  return (
    <div className={`mc-tour-layer${fading ? ' is-fading' : ''}`} data-testid="spotlight-tour" data-auto-dismiss={autoDismiss ? 'true' : 'false'}>
      {layout.ringStyle && <div className="mc-tour-ring" style={layout.ringStyle} aria-hidden="true" />}
      <TourCard s={s} stepText={stepText} step={step} total={total} style={layout.cardStyle} cardRef={cardRef} nextRef={nextRef} onNext={onNext} onBack={onBack} onSkip={onSkip} />
    </div>
  );
}
