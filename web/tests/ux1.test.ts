// Unit tests for MC-UX1: useDismissable (outside click, Escape + focus, peer close, nesting),
// typography scale (no all-caps, tabular numbers, <70ch measure), and light/dark theme contrast.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextThemePref, parseThemePref } from '../src/hooks/useTheme';
import { THEME_STRINGS } from '../src/i18n/theme';
import {
  closeAllDismissables,
  dismissTopByEscape,
  handleOutsidePointer,
  openDismissableCount,
  registerDismissable,
  resetDismissableRegistry,
  type DismissableEntry,
} from '../src/useDismissable';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readCss = (rel: string) => fs.readFileSync(path.resolve(__dirname, '../src', rel), 'utf-8');

function fakeElement(children: unknown[] = []): HTMLElement {
  const el = {
    contains: (node: unknown) => node === el || children.includes(node),
  };
  return el as unknown as HTMLElement;
}

function makeEntry(
  el: HTMLElement,
  onClose: (restoreFocus: boolean) => void
): DismissableEntry {
  return {
    id: Symbol('entry'),
    getElement: () => el,
    contains: (target) => el.contains(target as Node),
    close: onClose,
  };
}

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

describe('useDismissable coordinator', () => {
  beforeEach(() => {
    resetDismissableRegistry();
  });

  it('closes an open popover on outside tap/click, while keeping it open on inside click', () => {
    const insideChild = {};
    const outsideNode = {};
    const panel = fakeElement([insideChild]);
    const onClose = vi.fn();

    registerDismissable(makeEntry(panel, onClose));
    expect(openDismissableCount()).toBe(1);

    handleOutsidePointer(insideChild as EventTarget);
    expect(onClose).not.toHaveBeenCalled();
    expect(openDismissableCount()).toBe(1);

    handleOutsidePointer(outsideNode as EventTarget);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(false);
    expect(openDismissableCount()).toBe(0);
  });

  it('closes on Escape and signals focus return to the opening trigger', () => {
    const panel = fakeElement();
    const onClose = vi.fn();
    registerDismissable(makeEntry(panel, onClose));

    expect(dismissTopByEscape()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledWith(true);
    expect(openDismissableCount()).toBe(0);
    expect(dismissTopByEscape()).toBe(false);
  });

  it('closes the first popover when a second peer popover opens', () => {
    const firstEl = fakeElement();
    const secondEl = fakeElement();
    const closeFirst = vi.fn();
    const closeSecond = vi.fn();

    registerDismissable(makeEntry(firstEl, closeFirst));
    expect(openDismissableCount()).toBe(1);

    registerDismissable(makeEntry(secondEl, closeSecond));
    expect(closeFirst).toHaveBeenCalledTimes(1);
    expect(closeFirst).toHaveBeenCalledWith(false);
    expect(closeSecond).not.toHaveBeenCalled();
    expect(openDismissableCount()).toBe(1);
  });

  it('keeps an ancestor disclosure open when a nested child opens, and Escape closes child first', () => {
    const childEl = fakeElement();
    const parentEl = fakeElement([childEl]);
    const closeParent = vi.fn();
    const closeChild = vi.fn();

    registerDismissable(makeEntry(parentEl, closeParent));
    registerDismissable(makeEntry(childEl, closeChild));

    expect(closeParent).not.toHaveBeenCalled();
    expect(openDismissableCount()).toBe(2);

    expect(dismissTopByEscape()).toBe(true);
    expect(closeChild).toHaveBeenCalledWith(true);
    expect(closeParent).not.toHaveBeenCalled();

    expect(dismissTopByEscape()).toBe(true);
    expect(closeParent).toHaveBeenCalledWith(true);
    closeAllDismissables();
    expect(openDismissableCount()).toBe(0);
  });
});

describe('Typography scale & no all-caps labels', () => {
  it('defines a stepped type scale with tabular figures and <70ch measure, without all-caps CSS', () => {
    const tokens = readCss('look/tokens.css');
    const gaps = readCss('look/gaps.css');
    const styles = readCss('styles.css');
    const frame = readCss('look/frame.css');

    expect(tokens).toContain('--type-num-card');
    expect(tokens).toContain('--measure: 64ch');
    expect(gaps).toContain('font-variant-numeric: tabular-nums');
    expect(frame).toContain('font-family: var(--font-name)');
    expect(styles).not.toMatch(/text-transform:\s*uppercase/i);
  });
});

describe('Theme switch & WCAG 4.5:1 contrast in light and dark themes', () => {
  it('defaults to light, cycles light -> dark -> system -> light, and localizes all states in en, hi, te', () => {
    expect(parseThemePref(null)).toBe('light');
    expect(parseThemePref('invalid')).toBe('light');
    expect(nextThemePref('system')).toBe('light');
    expect(nextThemePref('light')).toBe('dark');
    expect(nextThemePref('dark')).toBe('system');

    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = THEME_STRINGS[lang];
      expect(s.states.system.length).toBeGreaterThan(2);
      expect(s.states.light.length).toBeGreaterThan(2);
      expect(s.states.dark.length).toBeGreaterThan(2);
      expect(s.switchTo(s.states.light, s.states.dark)).toContain(s.states.dark);
    }
  });

  it('meets >= 4.5:1 text contrast on primary surfaces in both light and dark themes', () => {
    const pairs: Array<[string, string, string]> = [
      ['light ink on wall', '#0B2427', '#E6EEEC'],
      ['light ink-soft on wall', '#456065', '#E6EEEC'],
      ['light ink-soft on paper', '#456065', '#ffffff'],
      ['light rani-ink on paper', '#C2185B', '#ffffff'],
      ['light rani-ink on wall', '#C2185B', '#E6EEEC'],
      ['light white on rani', '#ffffff', '#C2185B'],
      ['dark ink on wall', '#EEF6F5', '#071A1D'],
      ['dark ink on paper', '#EEF6F5', '#0E282C'],
      ['dark ink-soft on wall', '#A0C2C0', '#071A1D'],
      ['dark ink-soft on paper', '#A0C2C0', '#0E282C'],
      ['dark accent-ink on paper', '#76D7D2', '#0E282C'],
      ['dark rani-ink on paper', '#FF7AA8', '#0E282C'],
      ['dark rani-ink on wall', '#FF7AA8', '#071A1D'],
      ['dark pill-major', '#FFC2D7', '#4A152C'],
      ['dark pill-mod', '#FFE09A', '#42300B'],
      ['dark pill-ok', '#9EF0D0', '#0F3A2C'],
      ['dark pill-swap', '#99E8E3', '#103A3D'],
    ];
    for (const [label, fg, bg] of pairs) {
      expect(contrastRatio(fg, bg), `${label} (${fg} on ${bg})`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
