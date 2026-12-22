// Pure pixel preprocessing for the two readings, shared by the browser canvas and the Node benchmark.
export interface RgbaImage {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

/** Perceptual grayscale; transparent pixels are composited onto white. */
function toGray(rgba: RgbaImage['data'], n: number): Uint8Array {
  const gray = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const off = i * 4;
    const y = 0.299 * rgba[off]! + 0.587 * rgba[off + 1]! + 0.114 * rgba[off + 2]!;
    const alpha = (rgba[off + 3] ?? 255) / 255;
    gray[i] = Math.round(y * alpha + 255 * (1 - alpha));
  }
  return gray;
}

function percentile(hist: Uint32Array, target: number): number {
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v]!;
    if (acc >= target) return v;
  }
  return 255;
}

interface Stretched {
  pixels: Uint8ClampedArray;
  span: number;
}

/** Stretch the 2nd to 96th percentile to full range, which ignores bright foil highlights. */
function stretchContrast(gray: Uint8Array): Stretched {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]!++;
  const lo = percentile(hist, Math.floor(gray.length * 0.02));
  const hi = percentile(hist, Math.floor(gray.length * 0.96));
  const span = hi - lo;
  const gain = 255 / Math.max(16, span);
  return { pixels: Uint8ClampedArray.from(gray, (v) => (v - lo) * gain), span };
}

/** Mean of a square window around every pixel, computed with a summed-area table. */
function localMean(gray: ArrayLike<number>, width: number, height: number, radius: number): Float32Array {
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x]!;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1]! + row;
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius) * stride;
    const bottom = Math.min(height, y + radius + 1) * stride;
    const rows = (bottom - top) / stride;
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const sum = sums[bottom + right]! - sums[top + right]! - sums[bottom + left]! + sums[top + left]!;
      out[y * width + x] = sum / (rows * (right - left));
    }
  }
  return out;
}

function grayToRgba(gray: ArrayLike<number>): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0; i < gray.length; i++) {
    out.fill(gray[i]!, i * 4, i * 4 + 3);
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Only sharpen photos that do not already span full dynamic range; sharpening full-contrast photos amplifies grain. */
const LOW_CONTRAST_SPAN = 210;
const UNSHARP_AMOUNT = 0.65;

/** Reading 1: grayscale, whole-image contrast stretch, and mild 3x3 unsharp mask on low-contrast photos. */
export function preprocessRgbaPixels(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const { pixels: stretched, span } = stretchContrast(toGray(rgba, width * height));
  if (span >= LOW_CONTRAST_SPAN) return grayToRgba(stretched);
  const mean = localMean(stretched, width, height, 1);
  return grayToRgba(stretched.map((v, i) => Math.round(v + UNSHARP_AMOUNT * (v - mean[i]!))));
}

const LOCAL_CONTRAST_GAIN = 2.2;

/** Reading 2: each pixel is compared with its own neighbourhood, which evens out glare and shadow. */
export function preprocessLocalContrast(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const gray = toGray(rgba, width * height);
  const radius = Math.max(12, Math.round(Math.min(width, height) / 8));
  const mean = localMean(gray, width, height, radius);
  return grayToRgba(
    Uint8ClampedArray.from(gray, (v, i) => 170 + (v - mean[i]!) * LOCAL_CONTRAST_GAIN)
  );
}
