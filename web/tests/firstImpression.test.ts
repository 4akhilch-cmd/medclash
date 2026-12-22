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
const css = fs.readFileSync(path.resolve(__dirname, '../src/styles.css'), 'utf-8');
const jumpSrc = fs.readFileSync(path.resolve(__dirname, '../src/components/MobileClashJump.tsx'), 'utf-8');
const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));

describe('Phone 390x844 first screen ordering (UP2 item 2)', () => {
  it('places the clash list ahead of the second-opinion panel and summary bar on small screens', () => {
    const mobileBlock = css.slice(css.indexOf('/* UP2 Phone 390x844 first screen'));
    expect(mobileBlock).toContain('@media (max-width: 767px)');
    const clashesOrder = Number(mobileBlock.match(/#panel-checker > \.clashes-list[\s\S]*?order:\s*(\d+)/)?.[1]);
    const soOrder = Number(mobileBlock.match(/#panel-checker > \.so-panel[\s\S]*?order:\s*(\d+)/)?.[1]);
    const summaryOrder = Number(mobileBlock.match(/#panel-checker > \.results-summary-bar[\s\S]*?order:\s*(\d+)/)?.[1]);
    expect(clashesOrder).toBeGreaterThan(0);
    expect(clashesOrder).toBeLessThan(soOrder);
    expect(clashesOrder).toBeLessThan(summaryOrder);
  });

  it('moves the Share with doctor button below the active panel on small screens', () => {
    const mobileBlock = css.slice(css.indexOf('/* UP2 Phone 390x844 first screen'));
    const tabsOrder = Number(mobileBlock.match(/\.view-tabs\s*\{[\s\S]*?order:\s*(\d+)/)?.[1]);
    const panelOrder = Number(mobileBlock.match(/#panel-checker,[\s\S]*?order:\s*(\d+)/)?.[1]);
    const actionsOrder = Number(mobileBlock.match(/\.view-tabs-actions\s*\{[\s\S]*?order:\s*(\d+)/)?.[1]);
    expect(tabsOrder).toBeLessThan(panelOrder);
    expect(panelOrder).toBeLessThan(actionsOrder);
  });

  it('keeps MobileClashJump visible until the first clash card scrolls into the upper third', () => {
    const reached = Number(jumpSrc.match(/const REACHED_AT = ([0-9.]+)/)?.[1]);
    expect(reached).toBeGreaterThan(0);
    expect(reached).toBeLessThanOrEqual(0.4);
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
    expect(SAMPLE_TOUR_STRINGS.en.step3Title).toContain('Now the hardest case: one ingredient, hundreds of brands');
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
