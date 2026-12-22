import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { extractBrandCandidatesFromText, preprocessRgbaPixels } from '../src/ocr';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const openDir = path.join(repoRoot, 'data', 'strips', 'open');
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');
const tessdataDir = path.resolve(__dirname, '../public/tessdata');

async function preprocessWithSharp(
  filePath: string,
  rotationDeg: 0 | 90 | 180 | 270
): Promise<Buffer> {
  let pipeline = sharp(filePath).rotate();
  const meta = await pipeline.metadata();
  const origW = meta.width ?? 800;
  if (origW < 800) {
    pipeline = pipeline.resize({ width: Math.min(1200, origW * 2) });
  } else if (origW > 1200) {
    pipeline = pipeline.resize({ width: 1200 });
  }
  if (rotationDeg !== 0) {
    pipeline = pipeline.rotate(rotationDeg);
  }
  const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const processed = preprocessRgbaPixels(data, info.width, info.height);
  return sharp(Buffer.from(processed.buffer, processed.byteOffset, processed.byteLength), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
}

function expectedIngredientFromFilename(filename: string): string | null {
  const m = filename.match(/^\d+-([a-z]+)-/);
  if (!m?.[1] || m[1] === 'blister') return null;
  const raw = m[1].toLowerCase();
  return raw === 'amoxicillin' ? 'amoxycillin' : raw;
}

async function recognizePhotoWithRetries(
  worker: Awaited<ReturnType<typeof createWorker>>,
  fullPath: string,
  medDb: ReturnType<typeof bootNodeDb>
) {
  const buf0 = await preprocessWithSharp(fullPath, 0);
  const r0 = await worker.recognize(buf0);
  let combinedText = r0.data.text ?? '';
  let matches = extractBrandCandidatesFromText(combinedText, medDb, 5);
  if (matches.length > 0) return { combinedText, matches };
  for (const rot of [90, 270] as const) {
    const bufRot = await preprocessWithSharp(fullPath, rot);
    const rRot = await worker.recognize(bufRot);
    const rotText = rRot.data.text ?? '';
    if (!rotText.trim()) continue;
    combinedText = `${combinedText}\n${rotText}`;
    matches = extractBrandCandidatesFromText(combinedText, medDb, 5);
    if (matches.length > 0) break;
  }
  return { combinedText, matches };
}

describe('Real-world OCR benchmark over data/strips/open/ (38 labeled photos)', () => {
  it(
    'achieves >= 60% accuracy across the 38 openly licensed real strip/box photos',
    async () => {
      if (!fs.existsSync(openDir)) {
        return;
      }

      const files = fs
        .readdirSync(openDir)
        .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
        .sort();
      const labeled = files
        .map((f) => ({ file: f, expected: expectedIngredientFromFilename(f) }))
        .filter((x): x is { file: string; expected: string } => Boolean(x.expected));

      expect(labeled.length).toBeGreaterThanOrEqual(38);

      const wasmBytes = fs.readFileSync(wasmPath);
      const medDb = bootNodeDb(wasmBytes);

      const WORKER_COUNT = 4;
      const workers = await Promise.all(
        Array.from({ length: WORKER_COUNT }, () =>
          createWorker('eng', 1, { langPath: tessdataDir, cacheMethod: 'none' })
        )
      );

      let hits = 0;
      const misses: string[] = [];
      const hitDetails: string[] = [];
      let cursor = 0;

      try {
        await Promise.all(
          workers.map(async (worker) => {
            while (true) {
              const idx = cursor++;
              if (idx >= labeled.length) break;
              const item = labeled[idx]!;
              const fullPath = path.join(openDir, item.file);

              const { combinedText, matches } = await recognizePhotoWithRetries(worker, fullPath, medDb);

              const isCorrect = (ms: typeof matches) =>
                ms.some((m) => {
                  if (m.matchedIngredient?.toLowerCase() === item.expected) return true;
                  return m.brand.ingredients.some((i) => i.name.toLowerCase() === item.expected);
                });

              if (isCorrect(matches)) {
                hits++;
                const hitM = matches.find(
                  (m) =>
                    m.matchedIngredient?.toLowerCase() === item.expected ||
                    m.brand.ingredients.some((i) => i.name.toLowerCase() === item.expected)
                );
                hitDetails.push(
                  `${item.file} -> ${hitM?.brand.name} [${hitM?.matchKind}:${hitM?.matchedText}]`
                );
              } else {
                const topStr = matches[0]
                  ? `${matches[0].brand.name} (${matches[0].matchedText})`
                  : 'NONE';
                const snippet = combinedText.replace(/\s+/g, ' ').trim().slice(0, 90);
                misses.push(
                  `${item.file} [exp=${item.expected}] -> got=${topStr} | ocr="${snippet}"`
                );
              }
            }
          })
        );
      } finally {
        await Promise.all(workers.map((w) => w.terminate()));
      }

      const rate = (hits / labeled.length) * 100;
      console.log(
        `\n[OCR Benchmark] Real photos matched: ${hits} / ${labeled.length} (${rate.toFixed(1)}%)`
      );
      if (misses.length > 0) {
        console.log(`[OCR Benchmark] Misses (${misses.length}):\n  ${misses.join('\n  ')}`);
      }

      expect(rate).toBeGreaterThanOrEqual(60);
    },
    180000
  );
});
