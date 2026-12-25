import { describe, expect, it } from 'vitest';
import { pickFocused, readFocusKeys } from '../src/focusFinding';

const FINDINGS = [
  { id: 'a', brandKeys: ['plavix75', 'prilosecotc20'] },
  { id: 'b', brandKeys: ['zanaflex4', 'cipro500'] },
];

describe('a link can name the warning it promised', () => {
  it('reads the focus keys out of the hash', () => {
    expect(readFocusKeys('#cabinet=a,b&country=us&focus=zanaflex4,cipro500')).toEqual(['zanaflex4', 'cipro500']);
    expect(readFocusKeys('#cabinet=a,b')).toEqual([]);
  });

  it('opens the warning holding every named medicine, and falls back when there is none', () => {
    expect(pickFocused(FINDINGS, ['zanaflex4', 'cipro500'])).toBe('b');
    expect(pickFocused(FINDINGS, ['plavix75'])).toBe('a');
    expect(pickFocused(FINDINGS, ['nosuchbrand'])).toBeNull();
    expect(pickFocused(FINDINGS, [])).toBeNull();
  });
});

describe('a link inside the app reloads the page only when it has to', () => {
  const base = '#country=us&cabinet=a,b';
  it('swaps a cabinet in place, and loads afresh for another country, person or a bare link', async () => {
    const { reloadNeeded } = await import('../src/hashNav');
    expect(reloadNeeded(base, '#country=us&cabinet=c,d&focus=c', 'us')).toBe(false);
    expect(reloadNeeded('#cabinet=a', '#cabinet=c,d&country=us&focus=c', 'us')).toBe(false);
    expect(reloadNeeded(base, '#country=in&cabinet=c,d', 'us')).toBe(true);
    expect(reloadNeeded(base, '#country=us&person=Mom', 'us')).toBe(true);
    expect(reloadNeeded(base, '#country=us', 'us')).toBe(true);
    expect(reloadNeeded(base, '#nothing=1', 'us')).toBe(false);
  });
});
