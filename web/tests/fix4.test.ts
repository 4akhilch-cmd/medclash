// Unit tests for MC-FIX4: collision-free tour + Done tab, real boot progress + caching/preloads, shelf tightening, clean Gemini names.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { computeBootPercent, type BootProgress } from '../src/bootPreview';
import { BootProgressCard } from '../src/components/BootProgressCard';
import { findRecording } from '../src/secondOpinionClient';
import { formatBrandsForAi, resolveItem, type CabinetItem } from '../src/secondOpinionNames';
import { overlapArea, placeDesktopCard, ringStyleFor, type BoxRect } from '../src/spotlightTourLayout';
import { createSpotlightTourController } from '../src/spotlightTourLogic';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf-8');

describe('MC-FIX4 item 1: collision-free spotlight tour and Done returns to Warnings', () => {
  it('calls onDone when finishing step 6 so Done returns to the Warnings tab', () => {
    const onDone = vi.fn();
    const ctrl = createSpotlightTourController({
      onStateChange: vi.fn(),
      onStepAction: vi.fn(),
      onDone,
    });
    ctrl.startManual();
    for (let i = 0; i < 6; i++) ctrl.next();
    expect(ctrl.getState().open).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
    ctrl.dispose();
  });

  it('places desktop caption below the tightened shelf without covering target, labels, buttons, or search bar', () => {
    const wall: BoxRect = { top: 128, left: 126, width: 662, height: 422 };
    const hero: BoxRect = { top: 128, left: 812, width: 502, height: 694 };
    const addBar: BoxRect = { top: 838, left: 126, width: 1188, height: 56 };
    const style = placeDesktopCard(wall, 380, 148, 1440, 900, [addBar], [wall, hero]);
    const card: BoxRect = {
      top: parseInt(String(style.top), 10),
      left: parseInt(String(style.left), 10),
      width: 380,
      height: 148,
    };
    expect(overlapArea(card, wall)).toBe(0);
    expect(overlapArea(card, addBar)).toBe(0);
    expect(overlapArea(card, hero)).toBe(0);
  });

  it('hides the highlight ring instead of clamping onto the mobile nav bar when target is offscreen', () => {
    expect(ringStyleFor({ top: 790, left: 12, width: 366, height: 380 }, 690)).toBeNull();
    const visible = ringStyleFor({ top: 120, left: 12, width: 366, height: 360 }, 690);
    expect(visible).toEqual({ top: '120px', left: '12px', width: '366px', height: '360px' });
  });
});

describe('MC-FIX4 item 2: cold boot preloads, caching headers, and live download progress', () => {
  it('computes honest download percentages and renders a live progress bar in en, hi, and te', () => {
    expect(computeBootPercent('wasm', 0, 9_500_000)).toBe(0);
    expect(computeBootPercent('wasm', 4_750_000, 9_500_000)).toBe(41);
    expect(computeBootPercent('wasm', 9_500_000, 9_500_000)).toBe(82);
    expect(computeBootPercent('data', 9_500_000, 9_500_000)).toBe(88);
    expect(computeBootPercent('check', 9_500_000, 9_500_000)).toBe(96);

    const progress: BootProgress = { stage: 'wasm', percent: 41, loadedBytes: 4_750_000, totalBytes: 9_500_000 };
    for (const lang of ['en', 'hi', 'te'] as const) {
      const html = renderToStaticMarkup(createElement(BootProgressCard, { country: 'us', lang, stage: 'wasm', progress }));
      expect(html).toContain('data-testid="boot-progress-bar"');
      expect(html).toContain('role="progressbar"');
      expect(html).toContain('aria-valuenow="41"');
      expect(html).toContain('41%');
    }
  });

  it('preloads us-seed.txt from index.html and configures immutable + Brotli/Vary headers in vercel.json', () => {
    const indexHtml = read('index.html');
    expect(indexHtml).toContain('rel="preload"');
    expect(indexHtml).toContain('/packs/us-seed.txt');

    const vercel = JSON.parse(read('vercel.json')) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const wasmRule = vercel.headers.find((h) => h.source === '/(.*).wasm');
    expect(wasmRule?.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' });
    expect(wasmRule?.headers).toContainEqual({ key: 'Vary', value: 'Accept-Encoding' });
    const brRule = vercel.headers.find((h) => h.source === '/(.*).wasm.br');
    expect(brRule?.headers).toContainEqual({ key: 'Content-Encoding', value: 'br' });
  });
});

describe('MC-FIX4 item 4: clean brand names for Gemini and reconciliation + recording match', () => {
  it('formats unseen and curated brands cleanly within 80 chars and preserves colliding strengths', () => {
    const formatted = formatBrandsForAi([
      { name: 'Ozempic 1', ingredients: [{ name: 'Semaglutide', mg: 1 }] },
      { name: 'Eliquis 5', ingredients: [{ name: 'Apixaban', mg: 5 }] },
      { name: 'Warfarin Sodium 5', ingredients: [{ name: 'Warfarin', mg: 5 }] },
      {
        name: 'NyQuil Severe Cold & Flu',
        ingredients: [
          { name: 'Acetaminophen', mg: 325 },
          { name: 'Dextromethorphan', mg: 10 },
          { name: 'Doxylamine', mg: 6.25 },
          { name: 'Phenylephrine', mg: 5 },
        ],
      },
    ]);
    expect(formatted[0]).toBe('Ozempic (semaglutide)');
    expect(formatted[1]).toBe('Eliquis (apixaban)');
    expect(formatted[2]).toBe('Warfarin Sodium');
    expect(formatted[3]!.length).toBeLessThanOrEqual(80);
    expect(formatted[3]).toContain('acetaminophen');

    const dupStrength = formatBrandsForAi([
      { name: 'Telma 40', ingredients: [{ name: 'Telmisartan', mg: 40 }] },
      { name: 'Telma 80', ingredients: [{ name: 'Telmisartan', mg: 80 }] },
    ]);
    expect(dupStrength).toEqual(['Telma 40 (telmisartan)', 'Telma 80 (telmisartan)']);
  });

  it('resolves clean AI names back to cabinet keys and matches recorded answers', () => {
    const items: CabinetItem[] = [
      { key: 'b:ozempic1', name: 'Ozempic 1' },
      { key: 'b:eliquis5', name: 'Eliquis 5' },
      { key: 'b:coumadin5', name: 'Coumadin 5' },
    ];
    expect(resolveItem('Ozempic (semaglutide)', items)).toBe('b:ozempic1');
    expect(resolveItem('Eliquis (apixaban)', items)).toBe('b:eliquis5');
    expect(resolveItem('Coumadin (warfarin)', items)).toBe('b:coumadin5');

    const recorded = JSON.parse(read('public/second-opinions.json')) as unknown;
    const hit = findRecording(recorded, {
      country: 'us',
      brands: [
        'NyQuil Severe Cold & Flu (acetaminophen)',
        'Synthroid (levothyroxine)',
        'Tums Regular Strength (calcium carbonate)',
        'Tylenol Extra Strength (acetaminophen)',
      ],
      foods: [],
    });
    expect(hit?.kind).toBe('recorded');
  });
});
