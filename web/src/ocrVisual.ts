// Local browser canvas helpers: renders the upright prepared photo and crops each matched name's ink.
import { drawPrepared } from './ocrBrowser';
import type { OcrBox, StripReadings } from './ocrTypes';
import type { ScannedMedicine } from './ocrVerdict';

export interface PreparedPhoto {
  dataUrl: string;
  width: number;
  height: number;
  /** Cropped ink image (data URL) keyed by ScannedMedicine.id. */
  crops: Record<string, string>;
}

const CROP_PAD = 12;

function clampBox(box: OcrBox, width: number, height: number): OcrBox {
  return {
    x0: Math.max(0, Math.floor(box.x0) - CROP_PAD),
    y0: Math.max(0, Math.floor(box.y0) - CROP_PAD),
    x1: Math.min(width, Math.ceil(box.x1) + CROP_PAD),
    y1: Math.min(height, Math.ceil(box.y1) + CROP_PAD),
  };
}

function cropRegion(source: HTMLCanvasElement, box: OcrBox): string | null {
  const b = clampBox(box, source.width, source.height);
  const w = b.x1 - b.x0;
  const h = b.y1 - b.y0;
  if (w < 4 || h < 4) return null;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source, b.x0, b.y0, w, h, 0, 0, w, h);
  return out.toDataURL('image/png');
}

export function primaryBox(med: ScannedMedicine): OcrBox | null {
  return med.evidence[0]?.box ?? med.evidence[1]?.box ?? null;
}

/** Draws the photo upright at the exact pixel scale of the OCR boxes and crops every matched name. */
export async function preparePhotoVisuals(
  url: string,
  strip: StripReadings,
  medicines: ScannedMedicine[]
): Promise<PreparedPhoto> {
  const canvas = await drawPrepared(url, strip.rotation);
  const crops: Record<string, string> = {};
  for (const med of medicines) {
    const box = primaryBox(med);
    if (!box) continue;
    const crop = cropRegion(canvas, box);
    if (crop) crops[med.id] = crop;
  }
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    width: canvas.width,
    height: canvas.height,
    crops,
  };
}
