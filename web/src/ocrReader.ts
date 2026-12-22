// Reads one photo twice with on-device Tesseract: different preprocessing and different page segmentation.
import type { ImageLike, Page, Worker, WorkerOptions } from 'tesseract.js';
import { preprocessLocalContrast, preprocessRgbaPixels, type RgbaImage } from './ocrPixels';
import type { OcrReading, OcrWord, Rotation, StripReadings } from './ocrTypes';

/** How the host (browser canvas or Node) loads pixels and hands them back to the OCR engine. */
export interface StripImageIo<Source> {
  load: (source: Source, rotation: Rotation) => Promise<RgbaImage>;
  encode: (image: RgbaImage) => Promise<ImageLike>;
}

export type ScanStage = 'engine' | 'reading1' | 'reading2';

export interface StripReader<Source> {
  read: (source: Source, onStage?: (stage: ScanStage) => void) => Promise<StripReadings>;
  close: () => Promise<void>;
}

/** Tesseract page segmentation modes: automatic layout, single block fallback, and sparse text. */
const PSM_AUTO = '3';
const PSM_BLOCK = '6';
const PSM_SPARSE = '11';
/** Fewer confident characters than this at 0 degrees suggests angled layout or a sideways strip. */
const MIN_CHARS_UPRIGHT = 16;
const MIN_ORIENT_CONFIDENCE = 60;

function toWords(page: Page): OcrWord[] {
  const lines = (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  return lines.flatMap((line, index) =>
    line.words.map((w) => ({
      text: w.text,
      confidence: w.confidence,
      box: { x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 },
      line: index,
    }))
  );
}

function countAlnum(text: string): number {
  return (text.match(/[A-Za-z0-9]/g) ?? []).length;
}

function confidentAlnum(reading: OcrReading): number {
  return reading.words
    .filter((w) => w.confidence >= MIN_ORIENT_CONFIDENCE)
    .reduce((sum, w) => sum + countAlnum(w.text), 0);
}

/** Characters read, weighted by how sure the engine was; picks the right way up. */
function legibility(reading: OcrReading): number {
  return reading.words.reduce((sum, w) => sum + countAlnum(w.text) * w.confidence, 0);
}

async function recognize(worker: Worker, image: ImageLike, psm: string): Promise<OcrReading> {
  await worker.setParameters({ tessedit_pageseg_mode: psm as Tesseract.PSM });
  const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
  return { text: data.text ?? '', words: toWords(data) };
}

interface FirstReading {
  rotation: Rotation;
  image: RgbaImage;
  reading: OcrReading;
}

async function firstReading<Source>(
  worker: Worker,
  io: StripImageIo<Source>,
  source: Source
): Promise<FirstReading> {
  const prepare = async (rotation: Rotation) => {
    const image = await io.load(source, rotation);
    const { width, height } = image;
    const pixels = await io.encode({ data: preprocessRgbaPixels(image.data, width, height), width, height });
    return { rotation, image, pixels };
  };
  const upright = await prepare(0);
  let best: FirstReading = {
    rotation: 0,
    image: upright.image,
    reading: await recognize(worker, upright.pixels, PSM_AUTO),
  };
  if (confidentAlnum(best.reading) < MIN_CHARS_UPRIGHT) {
    const blockReading = await recognize(worker, upright.pixels, PSM_BLOCK);
    if (legibility(blockReading) > legibility(best.reading)) {
      best = { rotation: 0, image: upright.image, reading: blockReading };
    }
  }
  for (const rotation of [90, 270] as const) {
    if (confidentAlnum(best.reading) >= MIN_CHARS_UPRIGHT) break;
    const rotated = await prepare(rotation);
    const reading = await recognize(worker, rotated.pixels, PSM_AUTO);
    if (legibility(reading) > legibility(best.reading)) {
      best = { rotation, image: rotated.image, reading };
    }
  }
  return best;
}

/** Loads the OCR engine once; it stays warm for further photos until `close` is called. */
export async function createStripReader<Source>(
  io: StripImageIo<Source>,
  engine: Partial<WorkerOptions>
): Promise<StripReader<Source>> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, { cacheMethod: 'none', ...engine });
  return {
    read: async (source, onStage) => {
      onStage?.('reading1');
      const first = await firstReading(worker, io, source);
      onStage?.('reading2');
      const { data, width, height } = first.image;
      const pixels = await io.encode({ data: preprocessLocalContrast(data, width, height), width, height });
      const second = await recognize(worker, pixels, PSM_SPARSE);
      return { width, height, rotation: first.rotation, readings: [first.reading, second] };
    },
    close: async () => {
      await worker.terminate();
    },
  };
}
