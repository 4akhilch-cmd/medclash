import type { MedClashDb } from './db';
import type { BrandSummary } from './types';

export interface OcrBrandMatch {
  brand: BrandSummary;
  score: number;
  matchedText: string;
}

export interface SampleStrip {
  id: string;
  label: string;
  subtitle: string;
  imageUrl: string;
}

export const SAMPLE_STRIPS: SampleStrip[] = [
  {
    id: 'dolo-650',
    label: 'Dolo 650',
    subtitle: 'Paracetamol 650 mg',
    imageUrl: '/samples/dolo-650.png',
  },
  {
    id: 'sinarest',
    label: 'Sinarest',
    subtitle: 'Cold & Flu (Paracetamol 500 mg)',
    imageUrl: '/samples/sinarest.png',
  },
  {
    id: 'ecosprin-75',
    label: 'Ecosprin 75',
    subtitle: 'Aspirin 75 mg',
    imageUrl: '/samples/ecosprin-75.png',
  },
];

const PACKAGING_STOPWORDS = new Set([
  'tablet',
  'tablets',
  'tab',
  'tabs',
  'capsule',
  'capsules',
  'cap',
  'caps',
  'syrup',
  'suspension',
  'oral',
  'ip',
  'bp',
  'usp',
  'mg',
  'mcg',
  'ml',
  'gm',
  'g',
  'rx',
  'limited',
  'ltd',
  'pvt',
  'private',
  'pharma',
  'pharmaceutical',
  'pharmaceuticals',
  'labs',
  'laboratories',
  'micro',
  'centaur',
  'usv',
  'strip',
  'pack',
  'batch',
  'mfg',
  'exp',
  'mrp',
  'gastro',
  'resistant',
  'coated',
  'film',
  'each',
  'contains',
  'store',
  'cool',
  'dry',
  'place',
  'india',
  'for',
  'and',
  'with',
  'cold',
  'flu',
]);

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function charTrigrams(text: string): Set<string> {
  const s = ` ${text.trim().toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ')} `;
  const set = new Set<string>();
  if (s.length < 3) {
    set.add(s);
    return set;
  }
  for (let i = 0; i <= s.length - 3; i++) {
    set.add(s.slice(i, i + 3));
  }
  return set;
}

function trigramOverlap(a: string, b: string): number {
  const ta = charTrigrams(a);
  const tb = charTrigrams(b);
  let shared = 0;
  for (const t of ta) {
    if (tb.has(t)) shared++;
  }
  const denom = Math.max(1, Math.min(ta.size, tb.size));
  return shared / denom;
}

function buildCandidatePhrases(rawText: string): string[] {
  const phrases: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => {
    const cleaned = p.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 3) return;
    const norm = normalizeKey(cleaned);
    if (norm.length < 3 || /^\d+$/.test(norm)) return;
    if (!seen.has(norm)) {
      seen.add(norm);
      phrases.push(cleaned);
    }
  };

  const lines = rawText.split(/\r?\n/);
  for (const rawLine of lines) {
    const cleanedLine = rawLine
      .replace(/[-_•·|/,+:()[\]]+/g, ' ')
      .replace(/[^A-Za-z0-9 &]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanedLine) continue;

    const tokens = cleanedLine
      .split(' ')
      .filter((t) => t.length > 0 && !PACKAGING_STOPWORDS.has(t.toLowerCase()));

    // First 2-3 meaningful tokens on a line often form the exact brand name (e.g. "DOLO 650", "ECOSPRIN 75")
    if (tokens.length >= 2) {
      add(tokens.slice(0, 2).join(' '));
    }
    if (tokens.length >= 3) {
      add(tokens.slice(0, 3).join(' '));
    }

    for (let i = 0; i < tokens.length; i++) {
      const t1 = tokens[i]!;
      if (t1.length >= 4 && !/^\d+$/.test(t1)) {
        add(t1);
      }
      if (i + 1 < tokens.length) {
        const t2 = tokens[i + 1]!;
        if (!/^\d+$/.test(t1)) {
          add(`${t1} ${t2}`);
        }
      }
      if (i + 2 < tokens.length) {
        const t2 = tokens[i + 1]!;
        const t3 = tokens[i + 2]!;
        if (!/^\d+$/.test(t1)) {
          add(`${t1} ${t2} ${t3}`);
        }
      }
    }
  }

  return phrases;
}

/**
 * Match OCR-extracted words against Relate WASM brands using the exact same
 * 64-dim trigram vector index (`db.searchBrands`).
 */
export function extractBrandCandidatesFromText(
  ocrText: string,
  db: MedClashDb,
  maxMatches = 5
): OcrBrandMatch[] {
  const phrases = buildCandidatePhrases(ocrText);
  const bestByKey = new Map<string, OcrBrandMatch>();

  for (const phrase of phrases) {
    const { results } = db.searchBrands(phrase, 3);
    const phraseKey = normalizeKey(phrase);

    for (const brand of results) {
      const brandKey = normalizeKey(brand.name);
      const rawScore = typeof brand.score === 'number' ? brand.score : 0;
      const isExact = phraseKey === brandKey;
      const isStrongPrefix =
        phraseKey.length >= 5 &&
        (brandKey.startsWith(phraseKey) || phraseKey.startsWith(brandKey));
      const overlap = trigramOverlap(phrase, brand.name);

      if (!isExact && !isStrongPrefix && (rawScore < 0.62 || overlap < 0.45)) {
        continue;
      }

      const effectiveScore = isExact
        ? Math.max(rawScore, 0.99)
        : Math.min(0.99, Math.max(rawScore, overlap));

      const prev = bestByKey.get(brand.key);
      if (!prev || effectiveScore > prev.score) {
        bestByKey.set(brand.key, {
          brand,
          score: effectiveScore,
          matchedText: phrase,
        });
      }
    }
  }

  const sorted = Array.from(bestByKey.values()).sort((a, b) => b.score - a.score);
  // If we have a very high confidence exact/near-exact match (>= 0.90), drop weak tangential hits (< 0.72)
  if (sorted[0] && sorted[0].score >= 0.9) {
    return sorted.filter((m) => m.score >= 0.72).slice(0, maxMatches);
  }
  return sorted.slice(0, maxMatches);
}

export interface OcrOptions {
  langPath?: string;
  onProgress?: (pct: number, status: string) => void;
}

/**
 * Run 100% local in-browser (or Node) Tesseract.js OCR using self-hosted `eng.traineddata.gz`.
 */
export async function recognizeStripImage(
  imageSource: string | File | Blob | Buffer,
  options: OcrOptions = {}
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const langPath = options.langPath ?? '/tessdata';

  const worker = await createWorker('eng', 1, {
    langPath,
    cacheMethod: 'none',
    logger: (msg) => {
      if (options.onProgress && typeof msg.progress === 'number') {
        options.onProgress(Math.round(msg.progress * 100), msg.status ?? 'recognizing');
      }
    },
  });

  try {
    const result = await worker.recognize(imageSource);
    return result.data.text ?? '';
  } finally {
    await worker.terminate();
  }
}
