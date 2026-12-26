// Unit tests for GenHacks Healthcare polish & live-site defect fixes.
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { AppHeader } from '../src/components/AppHeader';
import { SpotlightTour } from '../src/components/SpotlightTour';
import { EMPTY_INSIGHTS, WhySummaryColumn } from '../src/components/WhySummaryColumn';
import { bootNodeDb } from '../src/db';
import { buildWarningFindings } from '../src/findingsModel';
import { readFocusKeys, resolveActiveFinding } from '../src/focusFinding';
import { clearStaleCabinetHash } from '../src/hooks/useCountryPack';
import { STRINGS, type Lang } from '../src/i18n';
import { LOOK_STRINGS } from '../src/i18n/look';
import { MAP_STRINGS } from '../src/i18n/medicineMap';
import { SHELF_TEST_STRINGS } from '../src/i18n/shelfTest';
import { spotlightStepText } from '../src/i18n/spotlightTour';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const usDb = bootNodeDb(wasm, undefined, 'us');
const BIG_8 = ['plavix75', 'prilosecotc20', 'lasix40', 'motrinib200', 'zocor40', 'norvasc5', 'zanaflex4', 'cipro500'];

describe('GenHacks polish: Healthcare framing & live-site defect fixes', () => {
  it.each(['en', 'hi', 'te'] as const)('renders the family healthcare subtitle in AppHeader (%s) and never calls anything safe', (lang: Lang) => {
    const html = renderToStaticMarkup(
      createElement(AppHeader, {
        t: STRINGS[lang],
        db: null,
        country: 'us',
        lang,
        theme: 'light',
        elderMode: false,
        judgeMode: false,
        storageMode: 'memory',
        activeTab: 'checker',
        clashCount: 2,
        onSelectTab: () => {},
        onCountryChange: () => {},
        onLangChange: () => {},
        onCycleTheme: () => {},
        onElderModeChange: () => {},
        onToggleJudgeMode: () => {},
      })
    );
    expect(html).toContain('data-testid="header-subtitle"');
    expect(html).toContain(STRINGS[lang].subtitle);
    expect(STRINGS[lang].subtitle.toLowerCase()).not.toContain('safe');
  });

  it('orders the focused Norvasc 5 + Zocor 40 FDA source button first on the 8-drug Why tab', () => {
    const check = usDb.checkCabinet(BIG_8, []);
    const findings = buildWarningFindings(check.clashes, check.triple, check.brain);
    const focusKeys = readFocusKeys('#cabinet=plavix75,zocor40,norvasc5&country=us&focus=zocor40,norvasc5');
    const active = resolveActiveFinding(findings, null, focusKeys);
    expect(active).not.toBeNull();

    const html = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: { ...EMPTY_INSIGHTS, forKey: 'k', clashes: check.clashes, gapCount: 0 },
        activeFinding: active,
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    const sourceBtns = [...html.matchAll(/class="why-source-btn"[^>]*><span>(.*?)<\/span>/g)].map((m) => m[1]);
    expect(sourceBtns).toHaveLength(2);
    expect(sourceBtns[0]).toMatch(/Norvasc 5.*Zocor 40|Zocor 40.*Norvasc 5/);
  });

  it('offers live AI check on unrecorded clash shelves on Why and uses non-recording unavailable copy', () => {
    const check = usDb.checkCabinet(BIG_8, []);
    const unrecordedHtml = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: {
          ...EMPTY_INSIGHTS,
          forKey: 'k',
          clashes: check.clashes,
          recordedMeta: null,
          liveStatus: 'unavailable',
          runLive: () => {},
        },
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    expect(unrecordedHtml).toContain('data-testid="why-run-live-btn"');
    expect(unrecordedHtml).toContain(LOOK_STRINGS.en.askAiCheck);
    expect(unrecordedHtml).toContain(MAP_STRINGS.en.liveUnavailableNoRec);
    expect(unrecordedHtml).not.toContain('showing the recorded answer');
  });

  it.each(['en', 'hi', 'te'] as const)('reports the measured gemini-3.6-flash stronger-model benchmark in ShelfTest (%s)', (lang: Lang) => {
    const fine = SHELF_TEST_STRINGS[lang].fine;
    expect(fine).toContain('gemini-3.6-flash');
    expect(fine).toContain('38–39');
    expect(fine).toContain('22.9');
    expect(fine.toLowerCase()).not.toContain('safe');
  });

  it('clears stale #cabinet / #country / #focus hashes on country switch while preserving unrelated hashes', () => {
    const replaceState = vi.fn();
    clearStaleCabinetHash({
      location: {
        pathname: '/',
        search: '',
        hash: '#cabinet=zocor40,norvasc5&country=us&focus=zocor40,norvasc5',
      } as Location,
      history: { replaceState } as unknown as History,
    });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/');

    replaceState.mockClear();
    clearStaleCabinetHash({
      location: { pathname: '/', search: '?judge=1', hash: '#top' } as Location,
      history: { replaceState } as unknown as History,
    });
    expect(replaceState).not.toHaveBeenCalled();
  });

  it('matches SpotlightTour step 0 and 1 copy to India Mom (3 medicines, 7th dose) and non-Mom shelves', () => {
    const inMomHtml = renderToStaticMarkup(
      createElement(SpotlightTour, {
        open: true,
        step: 0,
        total: 6,
        autoDismiss: true,
        lang: 'en',
        country: 'in',
        activePerson: 'Mom',
        onNext: () => {},
        onBack: () => {},
        onSkip: () => {},
      })
    );
    expect(inMomHtml).toContain("Mom&#x27;s three medicines");
    expect(inMomHtml).not.toContain('four medicines');
    expect(spotlightStepText('en', 1, 'in', 'Mom')).toContain('seventh dose');
    expect(spotlightStepText('en', 0, 'us', 'Mom')).toContain("Mom's four medicines");
    expect(spotlightStepText('en', 0, 'us', 'Grandpa')).not.toContain("Mom's");
    for (const lang of ['en', 'hi', 'te'] as const) {
      expect(spotlightStepText(lang, 0, 'in', 'Mom').toLowerCase()).not.toContain('safe');
      expect(spotlightStepText(lang, 1, 'in', 'Mom').toLowerCase()).not.toContain('safe');
      expect(spotlightStepText(lang, 0, 'us', 'Custom').toLowerCase()).not.toContain('safe');
    }
  });
});
