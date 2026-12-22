// Evaluates the actual two-reading scanner (createStripReader + judgeScan) on the 38 real photos.
import fs from 'node:fs';
import path from 'node:path';
import type { ScannedMedicine } from '../src/ocrVerdict';
import type { BrandSummary } from '../src/types';
import { bootGraph, createNodeStripReader, judge, webDir } from './ocrNodeIo';

export const OPEN_PHOTOS_DIR = path.resolve(webDir, '..', 'data', 'strips', 'open');

export type RealOutcomeBucket =
  | 'verifiedRight'
  | 'verifiedWrong'
  | 'confirmRight'
  | 'confirmWrong'
  | 'cantRead';

export interface RealPhotoCase {
  file: string;
  fullPath: string;
  expected: string;
}

export interface RealPhotoResult {
  file: string;
  expected: string;
  bucket: RealOutcomeBucket;
  elapsedMs: number;
  rotation: number;
  medicines: ScannedMedicine[];
  snippets: [string, string];
}

export interface RealEvalSummary {
  total: number;
  counts: Record<RealOutcomeBucket, number>;
  medianMs: number;
  meanMs: number;
  maxMs: number;
  results: RealPhotoResult[];
}

export function expectedIngredientFromFilename(filename: string): string | null {
  const match = filename.match(/^\d+-([a-z]+)-/);
  if (!match?.[1] || match[1] === 'blister') return null;
  const raw = match[1].toLowerCase();
  return raw === 'amoxicillin' ? 'amoxycillin' : raw;
}

export function listLabeledRealPhotos(): RealPhotoCase[] {
  if (!fs.existsSync(OPEN_PHOTOS_DIR)) return [];
  return fs
    .readdirSync(OPEN_PHOTOS_DIR)
    .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .sort()
    .flatMap((file) => {
      const expected = expectedIngredientFromFilename(file);
      return expected ? [{ file, fullPath: path.join(OPEN_PHOTOS_DIR, file), expected }] : [];
    });
}

function brandHasIngredient(brand: BrandSummary, expected: string): boolean {
  return brand.ingredients.some((i) => i.name.toLowerCase() === expected);
}

function medHasIngredient(med: ScannedMedicine, expected: string): boolean {
  if (med.ingredient?.toLowerCase() === expected) return true;
  return med.options.some((opt) => brandHasIngredient(opt, expected));
}

export function classifyRealOutcome(
  expected: string,
  medicines: ScannedMedicine[]
): RealOutcomeBucket {
  if (medicines.length === 0) return 'cantRead';
  const verified = medicines.filter((m) => m.state === 'verified');
  if (verified.length > 0) {
    const anyWrong = verified.some((m) => !m.options[0] || !brandHasIngredient(m.options[0], expected));
    return anyWrong ? 'verifiedWrong' : 'verifiedRight';
  }
  return medicines.some((m) => medHasIngredient(m, expected)) ? 'confirmRight' : 'confirmWrong';
}

function snippet(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 90);
}

function summarize(results: RealPhotoResult[]): RealEvalSummary {
  const counts: Record<RealOutcomeBucket, number> = {
    verifiedRight: 0,
    verifiedWrong: 0,
    confirmRight: 0,
    confirmWrong: 0,
    cantRead: 0,
  };
  for (const r of results) counts[r.bucket]++;
  const times = results.map((r) => r.elapsedMs).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const medianMs = times.length === 0 ? 0 : times[mid]!;
  const meanMs = times.length === 0 ? 0 : Math.round(times.reduce((s, t) => s + t, 0) / times.length);
  return { total: results.length, counts, medianMs, meanMs, maxMs: times[times.length - 1] ?? 0, results };
}

export async function runRealPhotosEval(
  cases: RealPhotoCase[],
  country: 'in' | 'us' = 'in',
  workerCount = 2
): Promise<RealEvalSummary> {
  const graph = bootGraph(country);
  const readers = await Promise.all(Array.from({ length: workerCount }, () => createNodeStripReader()));
  const out: RealPhotoResult[] = new Array(cases.length);
  let cursor = 0;

  try {
    await Promise.all(
      readers.map(async (reader) => {
        while (cursor < cases.length) {
          const idx = cursor++;
          const item = cases[idx]!;
          const t0 = performance.now();
          const strip = await reader.read(item.fullPath);
          const medicines = judge(strip, graph);
          out[idx] = {
            file: item.file,
            expected: item.expected,
            bucket: classifyRealOutcome(item.expected, medicines),
            elapsedMs: Math.round(performance.now() - t0),
            rotation: strip.rotation,
            medicines,
            snippets: [snippet(strip.readings[0].text), snippet(strip.readings[1].text)],
          };
        }
      })
    );
  } finally {
    await Promise.all(readers.map((r) => r.close()));
  }

  return summarize(out);
}
