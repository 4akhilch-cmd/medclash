import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { BOOT_PREVIEW_PACKS, getBootPreview } from '../src/bootPreview';
import { bootNodeDb } from '../src/db';
import { BOOT_PROGRESS_STRINGS } from '../src/i18n/bootProgress';
import { STRINGS } from '../src/i18n';
import { SAMPLE_TOUR_STRINGS } from '../src/i18n/sampleTour';
import { getSecondOpinion, OPINION_URL } from '../src/secondOpinionClient';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const warningsCss = fs.readFileSync(path.resolve(__dirname, '../src/look/warnings.css'), 'utf-8');
const frameCss = fs.readFileSync(path.resolve(__dirname, '../src/look/frame.css'), 'utf-8');
const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));

describe('Phone 390x844 first screen ordering (v2 approved look)', () => {
  it('places the main warning hero ahead of the shelf wall on phones (<= 700px)', () => {
    const mobileBlock = warningsCss.slice(warningsCss.indexOf('@media (max-width: 700px)'));
    expect(mobileBlock).toContain('.mc-say');
    const sayOrder = Number(mobileBlock.match(/\.mc-say\s*\{[\s\S]*?order:\s*(-?\d+)/)?.[1]);
    expect(sayOrder).toBeLessThan(0);
  });

  it('pins the 4-tab bar to the bottom on phones and reserves bottom padding so nothing is covered', () => {
    const mobileFrame = frameCss.slice(frameCss.indexOf('@media (max-width: 700px)'));
    expect(mobileFrame).toMatch(/\.mc-nav\s*\{[\s\S]*?position:\s*fixed/);
    const padBottom = Number(mobileFrame.match(/\.mc-page\s*\{[\s\S]*?padding:\s*0\s+16px\s+(\d+)px/)?.[1]);
    expect(padBottom).toBeGreaterThanOrEqual(100);
  });
});

describe('First-load story & progress preview (UP2 item 1)', () => {
  it('matches the real India and US default sample cabinets without drift', () => {
    for (const country of ['in', 'us'] as const) {
      const db = bootNodeDb(wasmBytes, undefined, country);
      const mom = db.listPeople().find((p) => p.name === 'Mom')!;
      const realNames = mom.brands.map((b) => b.name).sort();
      expect([...BOOT_PREVIEW_PACKS[country].brandNames].sort()).toEqual(realNames);
      const realCounts = new Map(db.listPeople().map((p) => [p.name, p.brands.length]));
      for (const p of BOOT_PREVIEW_PACKS[country].people) {
        expect(p.brands.length).toBe(realCounts.get(p.name));
      }
    }
  });

  it('asks the Dolo 650 + Sinarest question for India and avoids false names for custom #cabinet= links', () => {
    const inPrev = getBootPreview('in', '#country=in');
    expect(inPrev.pairNames).toEqual(['Dolo 650', 'Sinarest']);
    expect(BOOT_PROGRESS_STRINGS.en.pairQuestion(inPrev.pairNames![0], inPrev.pairNames![1])).toBe(
      'Dolo 650 and Sinarest: do they share an ingredient?'
    );
    const linkPrev = getBootPreview('in', '#country=in&cabinet=sinarest');
    expect(linkPrev.isCustomLink).toBe(true);
    expect(linkPrev.brandNames).toEqual([]);
    expect(linkPrev.pairNames).toBeNull();
  });

  it('provides honest progress copy in en, hi and te with disclaimer and no safety claims', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = BOOT_PROGRESS_STRINGS[lang];
      expect(s.steps.wasm).toBeTruthy();
      expect(s.steps.data).toBeTruthy();
      expect(s.steps.check).toBeTruthy();
      expect(s.honestNote.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
    expect(BOOT_PROGRESS_STRINGS.en.honestNote).toContain('Information only, not medical advice');
  });
});

describe('30-second sample case tour (UP2 item 4)', () => {
  it('covers double dose, AI vs graph, visible path, and unchecked pairs in en, hi and te', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = SAMPLE_TOUR_STRINGS[lang];
      expect(s.badge).toContain('30');
      expect(s.step1Short).toBeTruthy();
      expect(s.step2Short).toBeTruthy();
      expect(s.step3Short).toBeTruthy();
      expect(s.step4Short).toBeTruthy();
      expect(s.step4Desc.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
    expect(SAMPLE_TOUR_STRINGS.en.step3Title).toContain('one ingredient behind many brand names');
    expect(SAMPLE_TOUR_STRINGS.en.step4Desc).toContain('Information only, not medical advice');
  });

  it('falls back quickly to the labelled saved real answer when live AI is busy or slow', async () => {
    const recordings = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/second-opinions.json'), 'utf-8'));
    const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (url === OPINION_URL) {
        return new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('timed out', 'AbortError')));
        });
      }
      return Response.json(recordings);
    });
    const out = await getSecondOpinion(
      { country: 'in', brands: ['Dolo 650', 'Pan 40', 'Sinarest'], foods: [], lang: 'en' },
      { signal: new AbortController().signal, fetcher, timeoutMs: 30 }
    );
    expect(out.kind).toBe('recorded');
    if (out.kind === 'recorded') {
      expect(out.opinion.model).toContain('gemini');
      expect(out.recordedAt).toBe('2026-12-22');
    }
  });
});

describe('Judge hesitation fixes (UP2 item 5)', () => {
  it('fills first-load placeholder copy in en, hi and te instead of leaving an empty box', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      expect(BOOT_PROGRESS_STRINGS[lang].aiPendingNote.length).toBeGreaterThan(10);
      expect(BOOT_PROGRESS_STRINGS[lang].searchLoading.length).toBeGreaterThan(5);
    }
  });

  it('frames the phone bottom bar around details & next steps while keeping "clash" in English', () => {
    expect(STRINGS.en.mobileClashesJump(1)).toBe('1 clash: what to do & why');
    expect(STRINGS.en.mobileClashesJump(3)).toBe('3 clashes: what to do & why');
    expect(STRINGS.hi.mobileClashesJump(1)).toContain('टकराव');
    expect(STRINGS.te.mobileClashesJump(1)).toContain('ఘర్షణ');
  });
});
