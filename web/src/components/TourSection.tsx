// Wraps the guided tour overlay and wires it to the tour hook and current check result.
import type { Lang } from '../i18n';
import type { useGuidedTour } from '../hooks/useGuidedTour';
import { GuidedTour } from './GuidedTour';

interface TourSectionProps {
  tour: ReturnType<typeof useGuidedTour>;
  engineReady: boolean;
  clashCount: number;
  hasSwaps: boolean;
  lang: Lang;
}

export function TourSection({ tour, engineReady, clashCount, hasSwaps, lang }: TourSectionProps) {
  if (!tour.tourOpen) return null;
  return (
    <div className="tour-container">
      <GuidedTour
        open={tour.tourOpen}
        step={tour.tourStep}
        ready={engineReady}
        hasGrandpa={engineReady}
        clashCount={clashCount}
        hasSwaps={hasSwaps}
        lang={lang}
        onStep1SelectGrandpa={tour.step1}
        onStep2InspectClash={tour.step2}
        onStep3ApplySwap={tour.step3}
        onJumpUnchecked={tour.jumpToUnchecked}
        onSkip={tour.skip}
        onFinish={tour.skip}
        onSetStep={tour.setTourStep}
      />
    </div>
  );
}
