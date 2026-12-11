// Guided "Try 3-step demo" tour state and step handlers.
import { useCallback, useState } from 'react';
import { TOUR_STORAGE_KEY, type TourStep } from '../components/GuidedTour';
import type { ResultsTab } from '../appTypes';
import type { CountryCode } from '../types';

function persistTourDone(): void {
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function scrollToFirstClash(): void {
  requestAnimationFrame(() => {
    document.querySelector('.clash-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

export function useGuidedTour(
  switchCountry: (next: CountryCode, personName?: string) => Promise<void>,
  setActiveTab: (tab: ResultsTab) => void
) {
  // Collapsed by default so the first clash card is immediately visible above the fold
  const [tourOpen, setTourOpen] = useState<boolean>(false);
  const [tourStep, setTourStep] = useState<TourStep>(1);

  const start = useCallback(() => {
    setActiveTab('checker');
    setTourStep(1);
    setTourOpen(true);
  }, [setActiveTab]);

  const skip = useCallback(() => {
    setTourOpen(false);
    persistTourDone();
  }, []);

  const step1 = useCallback(() => {
    setActiveTab('checker');
    void switchCountry('us', 'Mom').then(() => setTourStep(2));
  }, [setActiveTab, switchCountry]);

  const step2 = useCallback(() => {
    setActiveTab('checker');
    setTourStep(3);
    scrollToFirstClash();
  }, [setActiveTab]);

  const step3 = useCallback(() => {
    setActiveTab('checker');
    void switchCountry('in', 'Mom').then(() => {
      setTourStep('done');
      persistTourDone();
      scrollToFirstClash();
    });
  }, [setActiveTab, switchCountry]);

  /** Finishes the tour when the user applies the swap it asked for. */
  const onSwapApplied = useCallback(() => {
    if (tourOpen && tourStep !== 'done') {
      setTourStep('done');
      persistTourDone();
    }
  }, [tourOpen, tourStep]);

  return { tourOpen, tourStep, setTourStep, start, skip, step1, step2, step3, onSwapApplied };
}
