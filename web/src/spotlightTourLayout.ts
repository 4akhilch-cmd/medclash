// Pure geometry & collision-avoidance helpers for the 6-step spotlight tour ring and caption card.
import type { CSSProperties } from 'react';

export interface BoxRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const NARROW_TOUR_WIDTH = 700;
const CARD_GAP = 12;
const VIEW_PAD = 12;

const HARD_OBSTACLE_SELECTORS = [
  '.mc-add-bar',
  '.mc-act',
  '.mc-hero-action-strip',
  '.mc-fam-bar',
  '.mc-niche-caption',
  '.mc-tabs',
  '.mc-nav',
];

const SOFT_OBSTACLE_SELECTORS = ['.mc-wall', '#first-clash-card', '.so-panel'];

export function padRect(r: BoxRect, pad: number): BoxRect {
  return { top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
}

export function overlapArea(a: BoxRect, b: BoxRect): number {
  const x = Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));
  return x * y;
}

function totalOverlap(cand: BoxRect, rects: readonly BoxRect[]): number {
  let sum = 0;
  for (const r of rects) sum += overlapArea(cand, r);
  return sum;
}

/** Measures an element's own viewport box without distorting off-screen elements onto the nav bar. */
export function measureElementBox(el: HTMLElement, vw: number, pad = 5): BoxRect | null {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  const left = Math.max(4, r.left - pad);
  const right = Math.min(vw - 4, r.right + pad);
  return { top: r.top - pad, left, width: Math.max(0, right - left), height: r.height + pad * 2 };
}

/** Builds fixed positioning for the highlight ring, hiding it when the target is scrolled out of view. */
export function ringStyleFor(rect: BoxRect | null, visibleBottom: number): CSSProperties | null {
  if (!rect || rect.width <= 12 || rect.height <= 12) return null;
  if (rect.top + rect.height <= 8 || rect.top >= visibleBottom - 8) return null;
  return {
    top: `${Math.round(rect.top)}px`,
    left: `${Math.round(rect.left)}px`,
    width: `${Math.round(rect.width)}px`,
    height: `${Math.round(rect.height)}px`,
  };
}

function collectVisibleRects(selectors: readonly string[], pad: number, vh: number): BoxRect[] {
  const out: BoxRect[] = [];
  for (const sel of selectors) {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.top >= vh) continue;
      out.push(padRect({ top: r.top, left: r.left, width: r.width, height: r.height }, pad));
    }
  }
  return out;
}

function buildCandidates(
  target: BoxRect | null,
  cardW: number,
  cardH: number,
  vw: number,
  vh: number,
  hard: readonly BoxRect[]
): BoxRect[] {
  const clamp = (top: number, left: number): BoxRect => ({
    top: Math.max(VIEW_PAD, Math.min(vh - cardH - VIEW_PAD, Math.round(top))),
    left: Math.max(VIEW_PAD, Math.min(vw - cardW - VIEW_PAD, Math.round(left))),
    width: cardW,
    height: cardH,
  });
  const list: BoxRect[] = [];
  if (target) {
    const cx = target.left + target.width / 2 - cardW / 2;
    const cy = target.top + target.height / 2 - cardH / 2;
    const belowY = target.top + target.height + CARD_GAP;
    const aboveY = target.top - cardH - CARD_GAP;
    const leftX = target.left - cardW - CARD_GAP;
    const rightX = target.left + target.width + CARD_GAP;
    list.push(
      clamp(belowY, cx), clamp(belowY, target.left), clamp(belowY, target.left + target.width - cardW),
      clamp(aboveY, cx), clamp(aboveY, target.left), clamp(aboveY, target.left + target.width - cardW),
      clamp(target.top, leftX), clamp(cy, leftX), clamp(target.top + target.height - cardH, leftX),
      clamp(target.top, rightX), clamp(cy, rightX), clamp(target.top + target.height - cardH, rightX)
    );
  }
  for (const obs of hard) {
    const belowObs = obs.top + obs.height + 6;
    if (belowObs + cardH <= vh - VIEW_PAD) {
      list.push(clamp(belowObs, obs.left), clamp(belowObs, obs.left + obs.width - cardW));
    }
  }
  list.push(
    clamp(vh - cardH - VIEW_PAD, VIEW_PAD),
    clamp(vh - cardH - VIEW_PAD, vw - cardW - VIEW_PAD),
    clamp(VIEW_PAD, vw - cardW - VIEW_PAD),
    clamp(VIEW_PAD, VIEW_PAD)
  );
  return list;
}

/** Chooses a desktop caption box that avoids covering the target, buttons, bottle labels, and search row. */
export function placeDesktopCard(
  target: BoxRect | null,
  cardW: number,
  cardH: number,
  vw: number,
  vh: number,
  hard: readonly BoxRect[],
  soft: readonly BoxRect[]
): CSSProperties {
  const allHard = target ? [padRect(target, 6), ...hard] : hard;
  const cands = buildCandidates(target, cardW, cardH, vw, vh, allHard);
  const tCx = target ? target.left + target.width / 2 : vw / 2;
  const tCy = target ? target.top + target.height / 2 : vh / 2;
  let best = cands[0]!;
  let bestScore = Infinity;
  for (const c of cands) {
    const dist = Math.hypot(c.left + cardW / 2 - tCx, c.top + cardH / 2 - tCy);
    const score = totalOverlap(c, allHard) * 1000 + totalOverlap(c, soft) * 10 + dist * 0.001;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return { top: `${best.top}px`, left: `${best.left}px`, width: `${cardW}px` };
}

/** Computes desktop card style against live DOM obstacles; narrow screens use CSS bottom-bar layout. */
export function computeCardStyle(
  target: BoxRect | null,
  cardEl: HTMLElement | null
): CSSProperties {
  if (typeof window === 'undefined' || window.innerWidth <= NARROW_TOUR_WIDTH) return {};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(380, vw - 24);
  const measuredH = cardEl?.getBoundingClientRect().height ?? 0;
  const cardH = measuredH > 40 ? Math.ceil(measuredH) : 148;
  const hard = collectVisibleRects(HARD_OBSTACLE_SELECTORS, 6, vh);
  const soft = collectVisibleRects(SOFT_OBSTACLE_SELECTORS, 4, vh);
  return placeDesktopCard(target, cardW, cardH, vw, vh, hard, soft);
}

/** Measures the top of the slim mobile tour bar (or estimates above the bottom tab bar). */
export function narrowBarTop(cardEl: HTMLElement | null): number {
  if (typeof window === 'undefined') return 700;
  const cardTop = cardEl?.getBoundingClientRect().top ?? 0;
  if (cardTop > 120) return cardTop;
  const nav = document.querySelector<HTMLElement>('.mc-nav');
  const navTop = nav?.getBoundingClientRect().top ?? window.innerHeight - 64;
  return Math.max(200, navTop - 108);
}

export interface LayoutSnapshot {
  rect: BoxRect | null;
  cardStyle: CSSProperties;
  ringStyle: CSSProperties | null;
}

export const EMPTY_LAYOUT: LayoutSnapshot = { rect: null, cardStyle: {}, ringStyle: null };

export function isInsideTourCard(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el =
    'closest' in target && typeof target.closest === 'function'
      ? (target as Element)
      : 'parentElement' in target
        ? ((target as Node).parentElement as Element | null)
        : null;
  return Boolean(el?.closest('[data-testid="spotlight-tour-card"]'));
}

export function measureSnapshot(
  selector: string,
  cardEl: HTMLElement | null
): { el: HTMLElement; snap: LayoutSnapshot } | null {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const vw = window.innerWidth;
  const narrow = vw <= NARROW_TOUR_WIDTH;
  const rect = measureElementBox(el, vw);
  if (!rect) return null;
  const barTop = narrow ? narrowBarTop(cardEl) : window.innerHeight;
  return {
    el,
    snap: {
      rect,
      cardStyle: computeCardStyle(rect, cardEl),
      ringStyle: ringStyleFor(rect, narrow ? barTop : window.innerHeight),
    },
  };
}

/** Scrolls the target element into view above the slim mobile bar or comfortably in the desktop viewport. */
export function scrollTargetAboveBar(el: HTMLElement, narrow: boolean, barTop: number): boolean {
  const r = el.getBoundingClientRect();
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
  if (narrow) {
    const usableBottom = Math.max(180, barTop - 12);
    if (r.top >= 8 && r.bottom <= usableBottom) return false;
    const topPad = r.height <= usableBottom - 20 ? Math.max(10, Math.round((usableBottom - r.height) / 2)) : 10;
    window.scrollTo({ top: Math.max(0, window.scrollY + r.top - topPad), behavior });
    return true;
  }
  if (r.top >= 12 && r.bottom <= window.innerHeight - 12) return false;
  const tall = r.height > window.innerHeight * 0.65;
  el.scrollIntoView({ behavior, block: tall ? 'start' : 'center' });
  return true;
}
