// Pure state machine and helpers for the 6-step spotlight tour (quiet first-visit auto-start + guided mode).
export const SPOTLIGHT_TOUR_STORAGE_KEY = 'medclash_spotlight_tour_seen';
export const SPOTLIGHT_TOTAL_STEPS = 6;
export const SPOTLIGHT_SETTLE_MS = 500;
export const SPOTLIGHT_QUIET_TIMEOUT_MS = 6000;
export const SPOTLIGHT_FADE_MS = 350;

export const SPOTLIGHT_TARGETS: readonly string[] = [
  '.mc-wall',
  '#first-clash-card',
  '[data-testid="second-opinion"]',
  '.why-peacock-panel, [data-testid="medicine-map"]',
  '[data-testid="ai-vs-graph-panel"]',
  '[data-testid="doctor-tab"]',
];

const QUIET_ALLOWED_KEYS = new Set(['Enter', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown']);

export type AutoStartMode = 'quiet' | 'guided' | null;

export interface SpotlightTourState {
  open: boolean;
  step: number;
  autoDismiss: boolean;
  fading: boolean;
}

export const INITIAL_TOUR_STATE: SpotlightTourState = {
  open: false,
  step: 0,
  autoDismiss: false,
  fading: false,
};

export function hasTourQueryParam(search?: string): boolean {
  const raw = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  return new URLSearchParams(raw).get('tour') === '1';
}

export function hasSeenSpotlightTour(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(SPOTLIGHT_TOUR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSpotlightTourSeen(): void {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem(SPOTLIGHT_TOUR_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

export function getAutoStartMode(search?: string): AutoStartMode {
  if (hasTourQueryParam(search)) return 'guided';
  return hasSeenSpotlightTour() ? null : 'quiet';
}

export function shouldAutoStartSpotlightTour(search?: string): boolean {
  return getAutoStartMode(search) !== null;
}

export function isQuietDismissKey(key: string): boolean {
  return !QUIET_ALLOWED_KEYS.has(key);
}

export interface TourControllerDeps {
  onStateChange: (next: SpotlightTourState) => void;
  onStepAction: (step: number) => void;
  onDone?: () => void;
  onRestoreFocus?: () => void;
  settleMs?: number;
  timeoutMs?: number;
  fadeMs?: number;
  isReducedMotion?: () => boolean;
}

export class SpotlightTourController {
  private readonly deps: TourControllerDeps;
  private readonly settleMs: number;
  private readonly timeoutMs: number;
  private readonly fadeMs: number;
  private readonly reduced: () => boolean;
  private state: SpotlightTourState = { ...INITIAL_TOUR_STATE };
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  private fadeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(deps: TourControllerDeps) {
    this.deps = deps;
    this.settleMs = deps.settleMs ?? SPOTLIGHT_SETTLE_MS;
    this.timeoutMs = deps.timeoutMs ?? SPOTLIGHT_QUIET_TIMEOUT_MS;
    this.fadeMs = deps.fadeMs ?? SPOTLIGHT_FADE_MS;
    this.reduced = deps.isReducedMotion ?? prefersReducedMotion;
  }

  getState(): SpotlightTourState {
    return this.state;
  }

  private setState(next: SpotlightTourState): void {
    this.state = next;
    this.deps.onStateChange(next);
  }

  private clearTimers(): void {
    if (this.settleTimer !== null) { clearTimeout(this.settleTimer); this.settleTimer = null; }
    if (this.quietTimer !== null) { clearTimeout(this.quietTimer); this.quietTimer = null; }
    if (this.fadeTimer !== null) { clearTimeout(this.fadeTimer); this.fadeTimer = null; }
  }

  private closeNow(restoreFocus: boolean): void {
    this.clearTimers();
    if (!this.state.open && !this.state.fading) return;
    this.setState({ ...INITIAL_TOUR_STATE });
    if (restoreFocus) this.deps.onRestoreFocus?.();
  }

  private fadeClose(): void {
    this.quietTimer = null;
    if (!this.state.open || !this.state.autoDismiss || this.state.fading) return;
    if (this.reduced() || this.fadeMs <= 0) { this.closeNow(false); return; }
    this.setState({ ...this.state, fading: true });
    this.fadeTimer = setTimeout(() => { this.fadeTimer = null; this.closeNow(false); }, this.fadeMs);
  }

  private openQuiet(): void {
    this.settleTimer = null;
    if (this.state.open || hasSeenSpotlightTour()) return;
    markSpotlightTourSeen();
    this.setState({ open: true, step: 0, autoDismiss: true, fading: false });
    this.quietTimer = setTimeout(() => this.fadeClose(), this.timeoutMs);
  }

  startManual(): void {
    this.clearTimers();
    markSpotlightTourSeen();
    this.setState({ open: true, step: 0, autoDismiss: false, fading: false });
    this.deps.onStepAction(0);
  }

  scheduleAutoStart(search?: string): AutoStartMode {
    const mode = getAutoStartMode(search);
    if (!mode) return null;
    this.clearTimers();
    if (mode === 'guided') {
      this.settleTimer = setTimeout(() => this.startManual(), 0);
      return 'guided';
    }
    this.settleTimer = setTimeout(() => this.openQuiet(), this.settleMs);
    return 'quiet';
  }

  cancelPendingAutoStart(): void {
    if (this.settleTimer !== null) { clearTimeout(this.settleTimer); this.settleTimer = null; }
  }

  next(): void {
    this.clearTimers();
    if (!this.state.open) return;
    if (this.state.step + 1 >= SPOTLIGHT_TOTAL_STEPS) {
      markSpotlightTourSeen();
      this.closeNow(true);
      this.deps.onDone?.();
      return;
    }
    const target = this.state.step + 1;
    this.setState({ open: true, step: target, autoDismiss: false, fading: false });
    this.deps.onStepAction(target);
  }

  back(): void {
    this.clearTimers();
    if (!this.state.open || this.state.step <= 0) return;
    const target = this.state.step - 1;
    this.setState({ open: true, step: target, autoDismiss: false, fading: false });
    this.deps.onStepAction(target);
  }

  skip(restoreFocus = true): void {
    markSpotlightTourSeen();
    this.closeNow(restoreFocus);
  }

  dismissQuiet(): void {
    this.closeNow(false);
  }

  dispose(): void {
    this.clearTimers();
  }
}

export function createSpotlightTourController(deps: TourControllerDeps): SpotlightTourController {
  return new SpotlightTourController(deps);
}
