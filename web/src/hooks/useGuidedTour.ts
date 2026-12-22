// 30-second sample case walkthrough: double dose -> AI vs graph -> visible path -> what could not be checked.
import { useCallback, useState } from 'react';
import type { ResultsTab } from '../appTypes';
import { TOUR_STORAGE_KEY, type TourStep } from '../components/GuidedTour';
import type { CountryCode } from '../types';

function persistTourDone(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function scrollToSelector(selector: string, block: ScrollLogicalPosition = 'center'): void {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block });
  });
}

function openDetails(selector: string): void {
  const el = document.querySelector<HTMLDetailsElement>(selector);
  if (el) el.open = true;
}

function waitForElement(selector: string, onFound: () => void, tries = 40): void {
  if (document.querySelector(selector)) {
    onFound();
    return;
  }
  if (tries <= 0) return;
  window.setTimeout(() => waitForElement(selector, onFound, tries - 1), 80);
}

export function useGuidedTour(
  switchCountry: (next: CountryCode, personName?: string) => Promise<void>,
  setActiveTab: (tab: ResultsTab) => void,
  onTriggerSecondOpinion?: () => void
) {
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<TourStep>(1);

  const start = useCallback(() => {
    setActiveTab('checker');
    setTourStep(1);
    setTourOpen(true);
    // Load the case now, so the first card and its story are on screen together.
    void switchCountry('us', 'Mom');
  }, [setActiveTab, switchCountry]);

  const skip = useCallback(() => {
    setTourOpen(false);
    persistTourDone();
  }, []);

  const step1 = useCallback(() => {
    setActiveTab('checker');
    void switchCountry('us', 'Mom').then(() => {
      setTourStep(2);
      scrollToSelector('#first-clash-card', 'start');
    });
  }, [setActiveTab, switchCountry]);

  const step2 = useCallback(() => {
    setActiveTab('checker');
    onTriggerSecondOpinion?.();
    setTourStep(3);
    scrollToSelector('[data-testid="second-opinion"]', 'start');
  }, [setActiveTab, onTriggerSecondOpinion]);

  const step3 = useCallback(() => {
    setActiveTab('checker');
    void switchCountry('in', 'Mom').then(() => {
      setTourStep('done');
      persistTourDone();
      waitForElement('#first-clash-card', () => {
        openDetails('#first-clash-card details.clash-why');
        openDetails('details[data-testid="pair-matrix"]');
        onTriggerSecondOpinion?.();
        // The AI answer grows the page above the card, so scroll once it has settled.
        window.setTimeout(() => scrollToSelector('#first-clash-card', 'start'), 700);
      });
    });
  }, [setActiveTab, switchCountry, onTriggerSecondOpinion]);

  const jumpToUnchecked = useCallback(() => {
    openDetails('details[data-testid="pair-matrix"]');
    scrollToSelector('[data-testid="pair-matrix"]', 'start');
  }, []);

  /** Finishes the tour when the user applies a swap during the walkthrough. */
  const onSwapApplied = useCallback(() => {
    if (tourOpen && tourStep !== 'done') {
      setTourStep('done');
      persistTourDone();
    }
  }, [tourOpen, tourStep]);

  return { tourOpen, tourStep, setTourStep, start, skip, step1, step2, step3, jumpToUnchecked, onSwapApplied };
}
