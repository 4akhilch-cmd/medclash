// Browser side of the scanner: loads photos on a canvas and starts the OCR engine from this site's own files.
import coreUrl from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import coreSimdUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import type { RgbaImage } from './ocrPixels';
import { createStripReader, type StripImageIo, type StripReader } from './ocrReader';
import type { Rotation } from './ocrTypes';

/** Longest side sent to the reader. Bigger photos get slower without reading better. */
const MAX_SIDE = 1600;
const SMALL_SIDE = 1000;

/** Smallest valid module that uses a SIMD instruction. */
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);

function absolute(url: string): string {
  return new URL(url, window.location.href).href;
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function newCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  return { canvas, ctx };
}

/** Draws the photo upright at reading size; boxes from the reader use these same pixels. */
export async function drawPrepared(url: string, rotation: Rotation): Promise<HTMLCanvasElement> {
  const image = await loadImage(url);
  const longest = Math.max(image.naturalWidth, image.naturalHeight, 1);
  const scale = Math.min(longest < SMALL_SIDE ? 1.6 : 1, MAX_SIDE / longest);
  const w = Math.max(1, Math.round(image.naturalWidth * scale));
  const h = Math.max(1, Math.round(image.naturalHeight * scale));
  const sideways = rotation === 90 || rotation === 270;
  const { canvas, ctx } = newCanvas(sideways ? h : w, sideways ? w : h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  return canvas;
}

const canvasIo: StripImageIo<string> = {
  load: async (url, rotation) => {
    const canvas = await drawPrepared(url, rotation);
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return { data, width: canvas.width, height: canvas.height };
  },
  encode: async ({ data, width, height }: RgbaImage) => {
    const { canvas, ctx } = newCanvas(width, height);
    ctx.putImageData(new ImageData(Uint8ClampedArray.from(data), width, height), 0, 0);
    return canvas;
  },
};

/** Every file the engine needs is served by this site, so scanning makes no third-party request. */
export function createBrowserStripReader(): Promise<StripReader<string>> {
  return createStripReader(canvasIo, {
    langPath: absolute('/tessdata'),
    workerPath: absolute(workerUrl),
    corePath: absolute(WebAssembly.validate(SIMD_PROBE) ? coreSimdUrl : coreUrl),
  });
}
