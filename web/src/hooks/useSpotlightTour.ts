// React hook for the 6-step in-place guided tour (quiet first-visit auto-start, ?tour=1 guided start, manual re-run).
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { ResultsTab } from '../appTypes';
import {
  createSpotlightTourController,
  getAutoStartMode,
  INITIAL_TOUR_STATE,
  isQuietDismissKey,
  SPOTLIGHT_TOTAL_STEPS,
  type SpotlightTourController,
  type SpotlightTourState,
} from '../spotlightTourLogic';
import type { CountryCode } from '../types';

export {
  createSpotlightTourController,
  getAutoStartMode,
  hasSeenSpotlightTour,
  hasTourQueryParam,
  isQuietDismissKey,
  markSpotlightTourSeen,
  prefersReducedMotion,
  shouldAutoStartSpotlightTour,
  SPOTLIGHT_FADE_MS,
  SPOTLIGHT_QUIET_TIMEOUT_MS,
  SPOTLIGHT_SETTLE_MS,
  SPOTLIGHT_TARGETS,
  SPOTLIGHT_TOTAL_STEPS,
  SPOTLIGHT_TOUR_STORAGE_KEY,
  type AutoStartMode,
  type SpotlightTourController,
  type SpotlightTourState,
} from '../spotlightTourLogic';

export interface UseSpotlightTourOptions {
  engineReady: boolean;
  firstClashReady: boolean;
  country: CountryCode;
  activePerson: string;
  selectPerson: (name: string) => void;
  switchCountry: (next: CountryCode, personName?: string) => Promise<void>;
  setActiveTab: (tab: ResultsTab) => void;
  setCompareOpen: (open: boolean) => void;
  triggerSecondOpinion: () => void;
}

function runStepAction(idx: number, opts: UseSpotlightTourOptions): void {
  const { country, activePerson, selectPerson, switchCountry, setActiveTab, setCompareOpen, triggerSecondOpinion } = opts;
  if (idx === 0) {
    setCompareOpen(false);
    setActiveTab('checker');
    if (country !== 'us') void switchCountry('us', 'Mom');
    else if (activePerson !== 'Mom') selectPerson('Mom');
  } else if (idx === 1) {
    setCompareOpen(false);
    setActiveTab('checker');
  } else if (idx === 2) {
    setCompareOpen(false);
    setActiveTab('checker');
    triggerSecondOpinion();
  } else if (idx === 3) {
    setCompareOpen(false);
    setActiveTab('explorer');
  } else if (idx === 4) {
    setActiveTab('checker');
    setCompareOpen(true);
  } else {
    setCompareOpen(false);
    setActiveTab('doctor');
  }
}

function attachSettleCancelListeners(onCancel: () => void): () => void {
  const cleanup = () => {
    window.removeEventListener('pointerdown', onInteract, { capture: true });
    window.removeEventListener('click', onInteract, { capture: true });
    window.removeEventListener('touchstart', onInteract, { capture: true });
    window.removeEventListener('keydown', onKey, { capture: true });
    window.removeEventListener('scroll', onInteract);
    window.removeEventListener('wheel', onInteract);
  };
  const onInteract = () => { cleanup(); onCancel(); };
  const onKey = (e: KeyboardEvent) => { if (isQuietDismissKey(e.key)) onInteract(); };
  window.addEventListener('pointerdown', onInteract, { capture: true });
  window.addEventListener('click', onInteract, { capture: true });
  window.addEventListener('touchstart', onInteract, { capture: true, passive: true });
  window.addEventListener('keydown', onKey, { capture: true });
  window.addEventListener('scroll', onInteract, { passive: true });
  window.addEventListener('wheel', onInteract, { passive: true });
  return cleanup;
}

function useAutoStartWhenSettled(
  ready: boolean,
  ctrlRef: MutableRefObject<SpotlightTourController | null>,
  settleCleanupRef: MutableRefObject<(() => void) | null>
): void {
  const checkedRef = useRef(false);
  useEffect(() => {
    if (!ready || checkedRef.current) return;
    if (!getAutoStartMode()) { checkedRef.current = true; return; }
    let cancelled = false;
    let rafId = 0;
    const tryStart = () => {
      if (cancelled || checkedRef.current || !ctrlRef.current) return;
      if (!document.querySelector('#first-clash-card')) {
        rafId = requestAnimationFrame(tryStart);
        return;
      }
      checkedRef.current = true;
      const mode = ctrlRef.current.scheduleAutoStart();
      if (mode === 'quiet') {
        settleCleanupRef.current?.();
        settleCleanupRef.current = attachSettleCancelListeners(() => ctrlRef.current?.cancelPendingAutoStart());
      }
    };
    rafId = requestAnimationFrame(tryStart);
    return () => { cancelled = true; cancelAnimationFrame(rafId); };
  }, [ready, ctrlRef, settleCleanupRef]);
}

function restoreTourTriggerFocus(): void {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('[data-testid="spotlight-tour-btn"]')?.focus();
  });
}

export function useSpotlightTour(opts: UseSpotlightTourOptions) {
  const [state, setState] = useState<SpotlightTourState>(INITIAL_TOUR_STATE);
  const optsRef = useRef(opts);
  const ctrlRef = useRef<SpotlightTourController | null>(null);
  const settleCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => { optsRef.current = opts; }, [opts]);

  useEffect(() => {
    const ctrl = createSpotlightTourController({
      onStateChange: (next) => {
        if (next.open) { settleCleanupRef.current?.(); settleCleanupRef.current = null; }
        setState(next);
      },
      onStepAction: (idx) => runStepAction(idx, optsRef.current),
      onDone: () => {
        optsRef.current.setCompareOpen(false);
        optsRef.current.setActiveTab('checker');
      },
      onRestoreFocus: restoreTourTriggerFocus,
    });
    ctrlRef.current = ctrl;
    return () => {
      settleCleanupRef.current?.();
      settleCleanupRef.current = null;
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  useAutoStartWhenSettled(opts.engineReady && opts.firstClashReady, ctrlRef, settleCleanupRef);

  const start = useCallback(() => { settleCleanupRef.current?.(); settleCleanupRef.current = null; ctrlRef.current?.startManual(); }, []);
  const next = useCallback(() => ctrlRef.current?.next(), []);
  const back = useCallback(() => ctrlRef.current?.back(), []);
  const skip = useCallback(() => ctrlRef.current?.skip(true), []);
  const dismissQuiet = useCallback(() => ctrlRef.current?.dismissQuiet(), []);

  return {
    open: state.open,
    step: state.step,
    autoDismiss: state.autoDismiss,
    fading: state.fading,
    total: SPOTLIGHT_TOTAL_STEPS,
    start,
    next,
    back,
    skip,
    dismissQuiet,
  };
}
