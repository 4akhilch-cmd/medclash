import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { extractBrandCandidatesFromText, recognizeStripImage } from '../src/ocr';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');
const publicDir = path.resolve(__dirname, '..', 'public');
const tessdataDir = path.join(publicDir, 'tessdata');
const samplesDir = path.join(publicDir, 'samples');

describe('Medicine strip OCR + Relate trigram vector matching', () => {
  const db = bootNodeDb(fs.readFileSync(wasmPath));

  it(
    'recognizes all 3 sample strip PNGs offline and matches the right Indian brands',
    async () => {

      const cases = [
        { file: 'dolo-650.png', expectedKey: 'dolo650', expectedName: 'Dolo 650' },
        { file: 'sinarest.png', expectedKey: 'sinarest', expectedName: 'Sinarest' },
        { file: 'ecosprin-75.png', expectedKey: 'ecosprin75', expectedName: 'Ecosprin 75' },
      ];

      for (const tc of cases) {
        const imgPath = path.join(samplesDir, tc.file);
        const text = await recognizeStripImage(imgPath, { langPath: tessdataDir });
        expect(text.trim().length).toBeGreaterThan(5);

        const matches = extractBrandCandidatesFromText(text, db);
        expect(matches.length).toBeGreaterThan(0);
        expect(matches[0]?.brand.key).toBe(tc.expectedKey);
        expect(matches[0]?.brand.name).toBe(tc.expectedName);
        expect(matches[0]?.score ?? 0).toBeGreaterThanOrEqual(0.8);
      }
    },
    30000
  );
});
