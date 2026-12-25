// Unit tests for MC-UX5: quiet first-visit auto-start once, 6s auto-dismiss, immediate dismiss on user activity, Next cancels timeout, ?tour=1 stays open.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpotlightTour } from '../src/components/SpotlightTour';
import { SPOTLIGHT_TOUR_STRINGS } from '../src/i18n/spotlightTour';
import {
  createSpotlightTourController,
  getAutoStartMode,
  hasSeenSpotlightTour,
  isQuietDismissKey,
  SPOTLIGHT_FADE_MS,
  SPOTLIGHT_QUIET_TIMEOUT_MS,
  SPOTLIGHT_SETTLE_MS,
  SPOTLIGHT_TOUR_STORAGE_KEY,
  type SpotlightTourState,
} from '../src/spotlightTourLogic';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tourCss = fs.readFileSync(path.resolve(__dirname, '../src/look/tour.css'), 'utf-8');

function installFakeWindow(store: Record<string, string>, opts: { search?: string; reducedMotion?: boolean } = {}) {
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
    location: { search: opts.search ?? '' },
    matchMedia: (q: string) => ({
      matches: q.includes('prefers-reduced-motion') ? Boolean(opts.reducedMotion) : false,
    }),
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('MC-UX5 quiet spotlight tour lifecycle', () => {
  it('auto-starts once on first visit (storing seen flag immediately on appear) and not twice', () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    installFakeWindow(store);

    const states: SpotlightTourState[] = [];
    const onStepAction = vi.fn();
    const ctrl1 = createSpotlightTourController({
      onStateChange: (s) => states.push(s),
      onStepAction,
    });

    expect(getAutoStartMode('')).toBe('quiet');
    expect(ctrl1.scheduleAutoStart('')).toBe('quiet');
    expect(ctrl1.getState().open).toBe(false);
    expect(hasSeenSpotlightTour()).toBe(false);

    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS);
    expect(ctrl1.getState()).toEqual({ open: true, step: 0, autoDismiss: true, fading: false });
    expect(store[SPOTLIGHT_TOUR_STORAGE_KEY]).toBe('1');
    expect(hasSeenSpotlightTour()).toBe(true);
    expect(onStepAction).not.toHaveBeenCalled();

    // A second visit on the same device must NOT auto-start.
    const ctrl2 = createSpotlightTourController({ onStateChange: vi.fn(), onStepAction: vi.fn() });
    expect(getAutoStartMode('')).toBeNull();
    expect(ctrl2.scheduleAutoStart('')).toBeNull();
    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS + 1000);
    expect(ctrl2.getState().open).toBe(false);

    // The "Take the tour" button always re-runs it in full guided mode.
    ctrl2.startManual();
    expect(ctrl2.getState()).toEqual({ open: true, step: 0, autoDismiss: false, fading: false });
    ctrl1.dispose();
    ctrl2.dispose();
  });

  it('closes itself quietly after ~6 seconds of doing nothing without advancing steps, respecting reduced motion', () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    installFakeWindow(store, { reducedMotion: false });

    const onRestoreFocus = vi.fn();
    const ctrl = createSpotlightTourController({
      onStateChange: vi.fn(),
      onStepAction: vi.fn(),
      onRestoreFocus,
    });

    ctrl.scheduleAutoStart('');
    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS);
    expect(ctrl.getState()).toEqual({ open: true, step: 0, autoDismiss: true, fading: false });

    // Just before timeout: still at step 0, does not advance on its own.
    vi.advanceTimersByTime(SPOTLIGHT_QUIET_TIMEOUT_MS - 100);
    expect(ctrl.getState()).toEqual({ open: true, step: 0, autoDismiss: true, fading: false });

    // At 6s: begins quiet fade out (no dialog, no step advance, no focus steal).
    vi.advanceTimersByTime(100);
    expect(ctrl.getState()).toEqual({ open: true, step: 0, autoDismiss: true, fading: true });

    // After fade finishes: completely closed without stealing focus.
    vi.advanceTimersByTime(SPOTLIGHT_FADE_MS);
    expect(ctrl.getState()).toEqual({ open: false, step: 0, autoDismiss: false, fading: false });
    expect(onRestoreFocus).not.toHaveBeenCalled();

    // With prefers-reduced-motion: disappears immediately at 6s with no fade state.
    const reducedStore: Record<string, string> = {};
    installFakeWindow(reducedStore, { reducedMotion: true });
    const reducedStates: SpotlightTourState[] = [];
    const reducedCtrl = createSpotlightTourController({
      onStateChange: (s) => reducedStates.push(s),
      onStepAction: vi.fn(),
    });
    reducedCtrl.scheduleAutoStart('');
    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS + SPOTLIGHT_QUIET_TIMEOUT_MS);
    expect(reducedCtrl.getState().open).toBe(false);
    expect(reducedStates.some((s) => s.fading)).toBe(false);
  });

  it('closes immediately on outside click/scroll/Escape or any key other than Enter and arrows', () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    installFakeWindow(store);

    const onRestoreFocus = vi.fn();
    const ctrl = createSpotlightTourController({
      onStateChange: vi.fn(),
      onStepAction: vi.fn(),
      onRestoreFocus,
    });

    ctrl.scheduleAutoStart('');
    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS);
    expect(ctrl.getState().open).toBe(true);

    // Click elsewhere / scroll / non-Enter key dismisses at once (no fade delay, no focus steal).
    ctrl.dismissQuiet();
    expect(ctrl.getState()).toEqual({ open: false, step: 0, autoDismiss: false, fading: false });
    expect(onRestoreFocus).not.toHaveBeenCalled();

    // Key classification: Enter and arrows do NOT dismiss; Escape, Tab, letters, Space DO dismiss.
    for (const allowed of ['Enter', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']) {
      expect(isQuietDismissKey(allowed), allowed).toBe(false);
    }
    for (const dismissKey of ['Escape', 'Tab', ' ', 'a', 'k', 'Backspace']) {
      expect(isQuietDismissKey(dismissKey), dismissKey).toBe(true);
    }
  });

  it('cancels the timeout for good when Next is pressed and runs as a normal guided tour', () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    installFakeWindow(store);

    const onStepAction = vi.fn();
    const ctrl = createSpotlightTourController({
      onStateChange: vi.fn(),
      onStepAction,
    });

    ctrl.scheduleAutoStart('');
    vi.advanceTimersByTime(SPOTLIGHT_SETTLE_MS + 2000);
    expect(ctrl.getState().autoDismiss).toBe(true);

    ctrl.next();
    expect(ctrl.getState()).toEqual({ open: true, step: 1, autoDismiss: false, fading: false });
    expect(onStepAction).toHaveBeenCalledWith(1);

    // Well past the 6s timeout, the tour stays open at step 2.
    vi.advanceTimersByTime(30000);
    expect(ctrl.getState()).toEqual({ open: true, step: 1, autoDismiss: false, fading: false });

    // Finishes normally after stepping through step 6.
    ctrl.next();
    ctrl.next();
    ctrl.next();
    ctrl.next();
    expect(ctrl.getState().step).toBe(5);
    ctrl.next();
    expect(ctrl.getState().open).toBe(false);
  });

  it('starts from ?tour=1 without auto-dismissing', () => {
    vi.useFakeTimers();
    const store: Record<string, string> = {};
    installFakeWindow(store, { search: '?tour=1' });

    const onStepAction = vi.fn();
    const ctrl = createSpotlightTourController({
      onStateChange: vi.fn(),
      onStepAction,
    });

    expect(getAutoStartMode('?tour=1')).toBe('guided');
    expect(ctrl.scheduleAutoStart('?tour=1')).toBe('guided');
    vi.advanceTimersByTime(10);
    expect(ctrl.getState()).toEqual({ open: true, step: 0, autoDismiss: false, fading: false });
    expect(onStepAction).toHaveBeenCalledWith(0);

    // Stays open indefinitely until skipped or finished.
    vi.advanceTimersByTime(60000);
    expect(ctrl.getState()).toEqual({ open: true, step: 0, autoDismiss: false, fading: false });

    ctrl.skip(true);
    expect(ctrl.getState().open).toBe(false);
  });

  it('keeps the page non-blocking (no 9999px modal backdrop), supports fade & reduced motion, and localizes en/hi/te', () => {
    expect(tourCss).toContain('pointer-events: none');
    expect(tourCss).not.toContain('9999px');
    expect(tourCss).toContain('.mc-tour-layer.is-fading');
    expect(tourCss).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);

    const quietMarkup = renderToStaticMarkup(
      createElement(SpotlightTour, {
        open: true,
        step: 0,
        total: 6,
        autoDismiss: true,
        fading: true,
        lang: 'en',
        onNext: () => undefined,
        onBack: () => undefined,
        onSkip: () => undefined,
      })
    );
    expect(quietMarkup).toContain('data-auto-dismiss="true"');
    expect(quietMarkup).toContain('is-fading');
    expect(quietMarkup).toContain('aria-modal="false"');

    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = SPOTLIGHT_TOUR_STRINGS[lang];
      expect(s.skip.length).toBeGreaterThan(1);
      expect(s.stepCounter(1, 6)).toBeTruthy();
      expect(s.steps[0]).not.toMatch(/\bsafe\b/i);
    }
  });
});
