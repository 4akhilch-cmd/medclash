// Node side of the scanner for tests: the same reader and matcher as the browser, with sharp in place of canvas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { bootNodeDb, type MedClashDb } from '../src/db';
import { extractBrandCandidatesFromText } from '../src/ocr';
import { buildCatalogue, type Catalogue } from '../src/ocrNameMatch';
import { createStripReader, type StripImageIo, type StripReader } from '../src/ocrReader';
import type { StripReadings } from '../src/ocrTypes';
import { judgeScan, type ScannedMedicine } from '../src/ocrVerdict';

export const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_SIDE = 1600;
const SMALL_SIDE = 1000;

const sharpIo: StripImageIo<string> = {
  load: async (file, rotation) => {
    const { data, info } = await sharp(file)
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .toBuffer({ resolveWithObject: true });
    const longest = Math.max(info.width, info.height);
    const scale = Math.min(longest < SMALL_SIDE ? 1.6 : 1, MAX_SIDE / longest);
    const raw = await sharp(data)
      .resize({ width: Math.round(info.width * scale) })
      .rotate(rotation)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data: raw.data, width: raw.info.width, height: raw.info.height };
  },
  encode: async ({ data, width, height }) =>
    sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } })
      .png()
      .toBuffer(),
};

export function createNodeStripReader(): Promise<StripReader<string>> {
  return createStripReader(sharpIo, { langPath: path.join(webDir, 'public', 'tessdata') });
}

export interface NodeGraph {
  db: MedClashDb;
  catalogue: Catalogue;
}

export function bootGraph(country: 'in' | 'us'): NodeGraph {
  const wasm = fs.readFileSync(path.join(webDir, 'node_modules/@relate/relate-wasm/relate_bg.wasm'));
  const db = bootNodeDb(wasm, undefined, country);
  return { db, catalogue: buildCatalogue(db.getAllBrands()) };
}

export function judge(strip: StripReadings, { db, catalogue }: NodeGraph): ScannedMedicine[] {
  const [first, second] = strip.readings;
  return judgeScan({
    strip,
    matches: [extractBrandCandidatesFromText(first.text, db, 8), extractBrandCandidatesFromText(second.text, db, 8)],
    catalogue,
  });
}
