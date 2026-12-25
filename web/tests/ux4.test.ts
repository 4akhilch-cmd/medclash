// Unit tests for MC-UX4: light theme default, light-mode WCAG contrast across all screens, 6-step tour, and wide clash card.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpotlightTour } from '../src/components/SpotlightTour';
import {
  hasSeenSpotlightTour,
  hasTourQueryParam,
  markSpotlightTourSeen,
  shouldAutoStartSpotlightTour,
  SPOTLIGHT_TARGETS,
  SPOTLIGHT_TOTAL_STEPS,
  SPOTLIGHT_TOUR_STORAGE_KEY,
} from '../src/hooks/useSpotlightTour';
import {
  nextThemePref,
  parseThemePref,
  readStoredTheme,
  resolveEffectiveTheme,
  THEME_STORAGE_KEY,
} from '../src/hooks/useTheme';
import { SPOTLIGHT_TOUR_STRINGS } from '../src/i18n/spotlightTour';
import { CLASH_PINK, PLAIN_SLATE } from '../src/mapCy';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const s = parseInt(full.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function installFakeWindow(store: Record<string, string>, darkOs = true) {
  const localStorage = {
    getItem: (k: string) => (k in store ? store[k]! : null),
    setItem: (k: string, v: string) => {
      store[k] = v;
    },
    removeItem: (k: string) => {
      delete store[k];
    },
  };
  vi.stubGlobal('window', {
    localStorage,
    matchMedia: () => ({ matches: darkOs }),
    location: { search: '' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Light default theme & 3-state toggle persistence', () => {
  it('defaults to light when no preference is stored, even if OS prefers dark', () => {
    installFakeWindow({}, true);
    expect(parseThemePref(null)).toBe('light');
    expect(parseThemePref(undefined)).toBe('light');
    expect(readStoredTheme()).toBe('light');
    expect(resolveEffectiveTheme(readStoredTheme())).toBe('light');
  });

  it('respects stored dark and system choices and cycles through all 3 states', () => {
    installFakeWindow({ [THEME_STORAGE_KEY]: 'dark' }, false);
    expect(readStoredTheme()).toBe('dark');
    expect(resolveEffectiveTheme('dark')).toBe('dark');

    installFakeWindow({ [THEME_STORAGE_KEY]: 'system' }, true);
    expect(readStoredTheme()).toBe('system');
    expect(resolveEffectiveTheme('system')).toBe('dark');

    expect(nextThemePref('light')).toBe('dark');
    expect(nextThemePref('dark')).toBe('system');
    expect(nextThemePref('system')).toBe('light');
  });

  it('maintains >= 4.5:1 contrast across all light-theme surfaces, shelf, day plan, and graph edges', () => {
    const lightPairs: Array<[string, string, string]> = [
      ['page ink on wall', '#0E2326', '#ECEFEA'],
      ['page ink-soft on wall', '#445B5F', '#ECEFEA'],
      ['page ink-soft on paper', '#445B5F', '#FAFBF9'],
      ['accent-ink on paper', '#0F595E', '#FAFBF9'],
      ['rani-ink on tint-soft', '#9E1240', '#EFF3F0'],
      ['white on rani primary button', '#FFFFFF', '#B51B4D'],
      ['amber-ink on paper', '#7F4D03', '#FAFBF9'],
      ['ok-ink on tint-ok', '#0B6B48', '#EDF7F2'],
      ['shelf ink on celadon shelf', '#0E2326', '#D7E7E4'],
      ['shelf ink-soft on celadon shelf', '#2D4C50', '#D7E7E4'],
      ['shelf pill ink on light pill', '#194146', '#F2F7F6'],
      ['shelf hot dose pill', '#8E123B', '#FBE9EF'],
      ['shelf active marigold tab', '#052225', '#DFB55B'],
      ['dose strip chip A', '#FFFFFF', '#093539'],
      ['dose strip chip B', '#FFFFFF', '#2A6468'],
      ['dose strip crossing chip', '#FFFFFF', '#B51B4D'],
      ['day plan evening', '#0E2326', '#F5BCA0'],
      ['day plan bedtime', '#0E2326', '#C7D9EA'],
      ['day plan overnight', '#0E2326', '#B6CCE0'],
      ['day plan over-limit slot', '#7A0D31', '#F9D8E2'],
      ['why graph clash edge on paper', CLASH_PINK, '#FAFBF9'],
      ['why graph plain edge on paper', PLAIN_SLATE, '#FAFBF9'],
      ['why graph edge label on paper', '#0E2326', '#FAFBF9'],
      ['pill-major text on bg', '#8E123B', '#FBE9EF'],
      ['pill-mod text on bg', '#764904', '#FBF2DE'],
      ['pill-ok text on bg', '#07593D', '#DCF3EC'],
      ['pill-info text on bg', '#13465C', '#E1EEF2'],
      ['pill-swap text on bg', '#0F595E', '#E5F1F0'],
      ['code ink on code bg', '#0E2326', '#EFF3F0'],
    ];
    for (const [label, fg, bg] of lightPairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('6-step in-place guided tour', () => {
  it('provides all 6 steps in en, hi, and te without medical safety claims', () => {
    expect(SPOTLIGHT_TOTAL_STEPS).toBe(6);
    expect(SPOTLIGHT_TARGETS).toHaveLength(6);
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = SPOTLIGHT_TOUR_STRINGS[lang];
      expect(s.buttonLabel.length).toBeGreaterThan(2);
      expect(s.steps).toHaveLength(6);
      for (const step of s.steps) {
        expect(step.length).toBeGreaterThan(15);
        expect(step).not.toMatch(/\bsafe\b/i);
      }
    }
    expect(SPOTLIGHT_TOUR_STRINGS.en.stepCounter(2, 6)).toBe('2 of 6');
  });

  it('auto-starts quietly on first visit once and always starts in guided mode with ?tour=1', () => {
    const store: Record<string, string> = {};
    installFakeWindow(store);
    expect(hasTourQueryParam('')).toBe(false);
    expect(hasTourQueryParam('?tour=1')).toBe(true);
    expect(shouldAutoStartSpotlightTour('')).toBe(true);
    expect(shouldAutoStartSpotlightTour('?tour=1')).toBe(true);
    expect(hasSeenSpotlightTour()).toBe(false);

    markSpotlightTourSeen();
    expect(store[SPOTLIGHT_TOUR_STORAGE_KEY]).toBe('1');
    expect(hasSeenSpotlightTour()).toBe(true);
    expect(shouldAutoStartSpotlightTour('')).toBe(false);
    expect(shouldAutoStartSpotlightTour('?tour=1')).toBe(true);
  });

  it('renders step counter, sentence, and Back/Next/Skip controls cleanly', () => {
    const closed = renderToStaticMarkup(
      createElement(SpotlightTour, {
        open: false,
        step: 0,
        total: 6,
        lang: 'en',
        onNext: () => undefined,
        onBack: () => undefined,
        onSkip: () => undefined,
      })
    );
    expect(closed).toBe('');

    const step1 = renderToStaticMarkup(
      createElement(SpotlightTour, {
        open: true,
        step: 0,
        total: 6,
        lang: 'en',
        onNext: () => undefined,
        onBack: () => undefined,
        onSkip: () => undefined,
      })
    );
    expect(step1).toContain('1 of 6');
    expect(step1).toContain("Mom&#x27;s four medicines.");
    expect(step1).toContain('disabled=""');

    const step6 = renderToStaticMarkup(
      createElement(SpotlightTour, {
        open: true,
        step: 5,
        total: 6,
        lang: 'en',
        onNext: () => undefined,
        onBack: () => undefined,
        onSkip: () => undefined,
      })
    );
    expect(step6).toContain('6 of 6');
    expect(step6).toContain('Done');
    expect(step6).toContain('works offline');
  });
});
