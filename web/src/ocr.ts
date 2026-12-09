import type { MedClashDb } from './db';
import type { BrandSummary, IngredientBrandGroup } from './types';

export interface OcrBrandMatch {
  brand: BrandSummary;
  score: number;
  matchedText: string;
  matchKind?: 'brand' | 'ingredient';
  matchedIngredient?: string;
  alternatives?: BrandSummary[];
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

export const US_SAMPLE_STRIPS: SampleStrip[] = [
  {
    id: 'tylenol-500',
    label: 'Tylenol Extra Strength',
    subtitle: 'Acetaminophen 500 mg',
    imageUrl: '/samples/tylenol-500.png',
  },
  {
    id: 'nyquil',
    label: 'NyQuil Severe Cold & Flu',
    subtitle: 'Acetaminophen 325 mg + Cold/Flu',
    imageUrl: '/samples/nyquil.png',
  },
  {
    id: 'plavix-75',
    label: 'Plavix 75',
    subtitle: 'Clopidogrel 75 mg',
    imageUrl: '/samples/plavix-75.png',
  },
];

export const SAMPLE_STRIPS_BY_COUNTRY: Record<'in' | 'us', SampleStrip[]> = {
  in: SAMPLE_STRIPS,
  us: US_SAMPLE_STRIPS,
};

const PACKAGING_STOPWORDS = new Set([
  'tablet', 'tablets', 'tab', 'tabs', 'capsule', 'capsules', 'cap', 'caps',
  'syrup', 'suspension', 'oral', 'ip', 'bp', 'usp', 'mg', 'mcg', 'ml', 'gm', 'g',
  'rx', 'limited', 'ltd', 'pvt', 'private', 'pharma', 'pharmaceutical',
  'pharmaceuticals', 'labs', 'laboratories', 'micro', 'centaur', 'usv',
  'strip', 'pack', 'batch', 'mfg', 'exp', 'mrp', 'gastro', 'resistant',
  'coated', 'film', 'filmtabletten', 'tablete', 'each', 'contains', 'store',
  'cool', 'dry', 'place', 'india', 'for', 'and', 'with', 'cold', 'flu',
  'teva', 'sandoz', 'ratiopharm', 'aurobindo', 'amneal', 'merck', 'actavis',
  'dosage', 'grain', 'effect', 'antiplatelet', 'danger', 'grossesse',
]);

/**
 * International INN spelling variants and common global originator names
 * mapped to canonical ingredient keys in Relate (`data/ingredients.csv`).
 */
const INGREDIENT_ALIASES: Record<string, string> = {
  acetaminophen: 'paracetamol',
  paracetamolum: 'paracetamol',
  amoxicillin: 'amoxycillin',
  amoxicilline: 'amoxycillin',
  amoxycillin: 'amoxycillin',
  amoxicilin: 'amoxycillin',
  clavulaanzuur: 'amoxycillin',
  amlodipin: 'amlodipine',
  amlodipinum: 'amlodipine',
  omeprazol: 'omeprazole',
  omeprazolum: 'omeprazole',
  pantoprazol: 'pantoprazole',
  pantoprazolum: 'pantoprazole',
  furosemid: 'furosemide',
  furosemidum: 'furosemide',
  diclofenacum: 'diclofenac',
  diclofenacnatrium: 'diclofenac',
  metformini: 'metformin',
  metforminum: 'metformin',
  acetylsalicylic: 'aspirin',
  acetylsalicyl: 'aspirin',
  acetylsalicylsaure: 'aspirin',
  simvastatinum: 'simvastatin',
  rosuvastatinum: 'rosuvastatin',
  atorvastatinum: 'atorvastatin',
  levothyroxin: 'levothyroxine',
  levothyroxinum: 'levothyroxine',
  ciprofloxacino: 'ciprofloxacin',
  ciprofloxacine: 'ciprofloxacin',
  sertralin: 'sertraline',
  sertralinum: 'sertraline',
  losartanum: 'losartan',
  telmisartanum: 'telmisartan',
  bisoprololi: 'bisoprolol',
  bisoprololum: 'bisoprolol',
  metoprololi: 'metoprolol',
  metoprololum: 'metoprolol',
  escitalopramum: 'escitalopram',
  ibuprofenum: 'ibuprofen',
  naproxenum: 'naproxen',
  azithromycinum: 'azithromycin',
  // Common international originator packaging names
  siofor: 'metformin',
  glucophage: 'metformin',
  diabetmin: 'metformin',
  concor: 'bisoprolol',
  cozaar: 'losartan',
  lozap: 'losartan',
  furorese: 'furosemide',
  losec: 'omeprazole',
  prilosec: 'omeprazole',
  amlator: 'atorvastatin',
  sumamed: 'azithromycin',
  zocor: 'simvastatin',
  naprosyn: 'naproxen',
  cipro: 'ciprofloxacin',
  cexidal: 'ciprofloxacin',
  bloxazoc: 'metoprolol',
  zoloft: 'sertraline',
  augmentin: 'amoxycillin',
  crocin: 'paracetamol',
};

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function alphaOnly(s: string): string {
  return s.toLowerCase().replace(/[^a-z]/g, '');
}

/**
 * Repair common foil-OCR character confusions (0->o, 1->l/i, 5->s, |->l)
 * ONLY inside alphabetic-dominant words so numeric strengths like 650/500 stay intact.
 */
export function normalizeOcrToken(token: string): string {
  const letters = (token.match(/[A-Za-z]/g) ?? []).length;
  if (letters < 3) return token;
  return token
    .replace(/(?<=[A-Za-z])0|0(?=[A-Za-z])/g, 'o')
    .replace(/(?<=[A-Za-z])1|1(?=[A-Za-z])/g, 'i')
    .replace(/(?<=[A-Za-z])5|5(?=[A-Za-z])/g, 's')
    .replace(/\|/g, 'l');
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

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n]!;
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
      .map(normalizeOcrToken)
      .filter((t) => t.length > 0 && !PACKAGING_STOPWORDS.has(t.toLowerCase()));

    if (tokens.length >= 2) add(tokens.slice(0, 2).join(' '));
    if (tokens.length >= 3) add(tokens.slice(0, 3).join(' '));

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
 * Generic ingredient fallback + fuzzy ingredient matcher against all Relate Ingredient nodes.
 * Handles exact substrings, whitespace-split foil words ("aithromy cin", "ETFORM N"),
 * international INN spellings, Levenshtein <= 2, and trigram overlap >= 0.55.
 */
export function matchIngredientsFromOcr(
  ocrText: string,
  ingredientGroups: IngredientBrandGroup[],
  maxMatches = 5
): OcrBrandMatch[] {
  if (!ocrText.trim() || ingredientGroups.length === 0) return [];

  const byIngKey = new Map<string, IngredientBrandGroup>();
  for (const g of ingredientGroups) byIngKey.set(g.key.toLowerCase(), g);

  // Extract words and collapsed adjacent word pairs from OCR text
  const rawLines = ocrText.split(/\r?\n/);
  const candidates: { raw: string; alpha: string }[] = [];
  const seenAlpha = new Set<string>();

  const pushCand = (raw: string) => {
    const a = alphaOnly(normalizeOcrToken(raw));
    if (a.length < 4 || PACKAGING_STOPWORDS.has(a)) return;
    if (!seenAlpha.has(a)) {
      seenAlpha.add(a);
      candidates.push({ raw: raw.trim(), alpha: a });
    }
  };

  const fullCollapsed = alphaOnly(
    rawLines
      .map((l) => l.split(/\s+/).map(normalizeOcrToken).join(' '))
      .join(' ')
  );

  for (const line of rawLines) {
    const words = line
      .replace(/[^A-Za-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      pushCand(words[i]!);
      if (i + 1 < words.length) {
        pushCand(`${words[i]} ${words[i + 1]}`);
      }
      if (i + 2 < words.length) {
        pushCand(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      }
    }
  }

  const bestByIng = new Map<string, { group: IngredientBrandGroup; score: number; matchedText: string }>();
  const recordHit = (group: IngredientBrandGroup, score: number, matchedText: string) => {
    if (group.brands.length === 0) return;
    const prev = bestByIng.get(group.key);
    if (!prev || score > prev.score) {
      bestByIng.set(group.key, { group, score, matchedText });
    }
  };

  // 1. Exact substring match in full collapsed text (catches split foil words like "Rosu vastatin")
  for (const group of ingredientGroups) {
    const ingAlpha = alphaOnly(group.name);
    if (ingAlpha.length >= 6 && fullCollapsed.includes(ingAlpha)) {
      const displayCand =
        candidates.find((c) => c.alpha.includes(ingAlpha) || ingAlpha.includes(c.alpha))?.raw ??
        group.name;
      recordHit(group, 0.96, displayCand);
    }
  }

  // 2. Alias & originator lookup (exact or substring >= 6 chars)
  for (const [alias, targetKey] of Object.entries(INGREDIENT_ALIASES)) {
    const group = byIngKey.get(targetKey);
    if (!group) continue;
    for (const c of candidates) {
      if (c.alpha === alias || (alias.length >= 6 && c.alpha.includes(alias))) {
        recordHit(group, 0.94, c.raw);
      } else if (alias.length >= 6 && c.alpha.length >= 6 && levenshtein(c.alpha, alias) <= 1) {
        recordHit(group, 0.86, c.raw);
      }
    }
    if (alias.length >= 6 && fullCollapsed.includes(alias)) {
      const displayCand =
        candidates.find((c) => c.alpha.includes(alias))?.raw ?? alias;
      recordHit(group, 0.92, displayCand);
    }
  }

  // 3. Fuzzy matching (stem/substring, Levenshtein <= 2, trigram overlap >= 0.55)
  for (const c of candidates) {
    if (c.alpha.length < 5) continue;
    for (const group of ingredientGroups) {
      const ingAlpha = alphaOnly(group.name);
      if (ingAlpha.length < 5) continue;

      if (c.alpha === ingAlpha) {
        recordHit(group, 0.98, c.raw);
        continue;
      }

      // Partial prefix/stem (e.g. "omeprazo" -> "omeprazole", "etformn" -> "metformin")
      if (
        c.alpha.length >= 6 &&
        ingAlpha.length >= 7 &&
        (ingAlpha.includes(c.alpha) || c.alpha.includes(ingAlpha)) &&
        Math.min(c.alpha.length, ingAlpha.length) / Math.max(c.alpha.length, ingAlpha.length) >= 0.6
      ) {
        recordHit(group, 0.88, c.raw);
        continue;
      }

      // Levenshtein distance <= 2 for longer words (>= 7 chars), <= 1 for 5-6 chars
      const lenDiff = Math.abs(c.alpha.length - ingAlpha.length);
      if (lenDiff <= 2) {
        const dist = levenshtein(c.alpha, ingAlpha);
        const maxDist = Math.min(c.alpha.length, ingAlpha.length) >= 7 ? 2 : 1;
        if (dist <= maxDist) {
          const score = Math.max(0.76, 0.92 - dist * 0.07);
          recordHit(group, score, c.raw);
          continue;
        }
      }

      // Trigram overlap >= 0.55 (rescues foil distortions like "Dictofey" -> "diclofenac")
      if (c.alpha.length >= 6 && lenDiff <= 3) {
        const ov = trigramOverlap(c.alpha, ingAlpha);
        if (ov >= 0.55 && c.alpha[0] === ingAlpha[0]) {
          recordHit(group, Math.min(0.84, ov), c.raw);
        }
      }
    }
  }

  return Array.from(bestByIng.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxMatches)
    .map((hit) => ({
      brand: hit.group.brands[0]!,
      score: hit.score,
      matchedText: hit.matchedText,
      matchKind: 'ingredient' as const,
      matchedIngredient: hit.group.name,
      alternatives: hit.group.brands.slice(0, 6),
    }));
}

/**
 * Match OCR-extracted words against Relate WASM brands using the 64-dim trigram vector index,
 * tightened with short-token false-positive guards, plus generic ingredient fallback.
 */
export function extractBrandCandidatesFromText(
  ocrText: string,
  db: MedClashDb,
  maxMatches = 5
): OcrBrandMatch[] {
  const phrases = buildCandidatePhrases(ocrText);
  const bestByKey = new Map<string, OcrBrandMatch>();

  for (const phrase of phrases) {
    const { results } = db.searchBrands(phrase, 4);
    const phraseKey = normalizeKey(phrase);
    const phraseAlpha = alphaOnly(phrase);

    for (const brand of results) {
      const brandKey = normalizeKey(brand.name);
      const brandAlpha = alphaOnly(brand.name);
      const brandHasDigits = /\d/.test(brand.name);
      const isExact = phraseKey === brandKey;

      // Short-token false-positive guard: require >= 4 alphabetic chars when matching numeric-suffix brands
      // or any non-exact fuzzy brand match (prevents "chez" -> Chexid, "REST" -> Kuffrest, "25" -> Aten-H 25)
      if (!isExact && phraseAlpha.length < 4) {
        continue;
      }
      if (brandHasDigits && phraseAlpha.length < 4) {
        continue;
      }

      const rawScore = typeof brand.score === 'number' ? brand.score : 0;
      const isStrongPrefix =
        phraseAlpha.length >= 4 &&
        brandAlpha.length >= 4 &&
        (brandKey.startsWith(phraseKey) || phraseKey.startsWith(brandKey));
      const overlap = trigramOverlap(phrase, brand.name);
      const alphaOv =
        phraseAlpha.length >= 4 && brandAlpha.length >= 4
          ? trigramOverlap(phraseAlpha, brandAlpha)
          : 0;

      // Guard against short-word & numeric-suffix collisions
      if (!isExact) {
        const minAlphaOv = phraseAlpha.length <= 4 ? 0.65 : 0.48;
        if (alphaOv < minAlphaOv) continue;
        if (phraseAlpha.length <= 4 && phraseAlpha[0] !== brandAlpha[0]) continue;
      }

      const passesFuzzy =
        (rawScore >= 0.62 && overlap >= 0.45) ||
        (rawScore >= 0.55 && overlap >= 0.5 && phraseAlpha[0] === brandAlpha[0]);

      if (!isExact && !isStrongPrefix && !passesFuzzy) {
        continue;
      }

      const effectiveScore = isExact
        ? Math.max(rawScore, 0.99)
        : Math.min(0.98, Math.max(rawScore, overlap));

      const prev = bestByKey.get(brand.key);
      if (!prev || effectiveScore > prev.score) {
        bestByKey.set(brand.key, {
          brand,
          score: effectiveScore,
          matchedText: phrase,
          matchKind: 'brand',
        });
      }
    }
  }

  const brandMatches = Array.from(bestByKey.values()).sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.03) return b.score - a.score;
    return (b.brand.popular ?? 0) - (a.brand.popular ?? 0);
  });

  // Generic ingredient fallback (handles non-Indian / generic boxes & foil distortions)
  const ingredientGroups =
    typeof db.listIngredientsWithTopBrands === 'function'
      ? db.listIngredientsWithTopBrands()
      : [];
  const ingredientMatches = matchIngredientsFromOcr(ocrText, ingredientGroups, maxMatches);

  // Merge brand + ingredient matches, preferring exact brand hits (>= 0.94) first
  const merged: OcrBrandMatch[] = [];
  const seenKeys = new Set<string>();
  const seenIngs = new Set<string>();

  const hasExactBrand = Boolean(brandMatches[0] && brandMatches[0].score >= 0.94);

  const primaryList = hasExactBrand
    ? [...brandMatches.filter((m) => m.score >= 0.72), ...ingredientMatches]
    : [...ingredientMatches, ...brandMatches];

  for (const m of primaryList) {
    if (seenKeys.has(m.brand.key)) continue;
    const ingKey = m.matchedIngredient?.toLowerCase();
    if (ingKey && seenIngs.has(ingKey)) continue;
    seenKeys.add(m.brand.key);
    if (ingKey) seenIngs.add(ingKey);
    merged.push(m);
    if (merged.length >= maxMatches) break;
  }

  return merged;
}

/**
 * Pure RGBA pixel preprocessor shared identically by Browser <canvas> and Node benchmarks:
 *   1. Perceptual grayscale
 *   2. Percentile contrast stretching (2nd–96th percentile) to suppress silver-foil specular glare
 *   3. Mild 3x3 unsharp mask to sharpen curved blister text
 */
export function preprocessRgbaPixels(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): Uint8ClampedArray {
  const n = width * height;
  const gray = new Uint8Array(n);
  const hist = new Uint32Array(256);

  for (let i = 0; i < n; i++) {
    const off = i * 4;
    const a = rgba[off + 3] ?? 255;
    // Composite transparent PNG backgrounds onto white (255) instead of black
    const r = a < 255 ? Math.round((rgba[off]! * a + 255 * (255 - a)) / 255) : rgba[off]!;
    const g = a < 255 ? Math.round((rgba[off + 1]! * a + 255 * (255 - a)) / 255) : rgba[off + 1]!;
    const b = a < 255 ? Math.round((rgba[off + 2]! * a + 255 * (255 - a)) / 255) : rgba[off + 2]!;
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    gray[i] = y;
    hist[y] = (hist[y] ?? 0) + 1;
  }

  // 2nd and 96th percentile bounds (ignores bright silver-foil specular highlights)
  const lowTarget = Math.floor(n * 0.02);
  const highTarget = Math.floor(n * 0.96);
  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v] ?? 0;
    if (acc >= lowTarget) {
      lo = v;
      break;
    }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v] ?? 0;
    if (acc >= highTarget) {
      hi = v;
      break;
    }
  }

  const span = Math.max(16, hi - lo);
  const stretched = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const val = Math.round(((gray[i]! - lo) * 255) / span);
    stretched[i] = val < 0 ? 0 : val > 255 ? 255 : val;
  }

  // Mild 3x3 unsharp mask
  const out = new Uint8ClampedArray(n * 4);
  for (let y = 0; y < height; y++) {
    const y0 = y > 0 ? y - 1 : 0;
    const y2 = y < height - 1 ? y + 1 : height - 1;
    for (let x = 0; x < width; x++) {
      const x0 = x > 0 ? x - 1 : 0;
      const x2 = x < width - 1 ? x + 1 : width - 1;
      const center = stretched[y * width + x]!;
      const avg =
        (stretched[y0 * width + x0]! +
          stretched[y0 * width + x]! +
          stretched[y0 * width + x2]! +
          stretched[y * width + x0]! +
          center +
          stretched[y * width + x2]! +
          stretched[y2 * width + x0]! +
          stretched[y2 * width + x]! +
          stretched[y2 * width + x2]!) /
        9;
      let sharp = Math.round(center + 0.65 * (center - avg));
      if (sharp < 0) sharp = 0;
      else if (sharp > 255) sharp = 255;
      const off = (y * width + x) * 4;
      out[off] = sharp;
      out[off + 1] = sharp;
      out[off + 2] = sharp;
      out[off + 3] = 255;
    }
  }

  return out;
}

async function preprocessImageInBrowser(
  source: string | File | Blob,
  rotationDeg: 0 | 90 | 180 | 270
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;

  let objectUrl: string | null = null;
  const srcUrl =
    typeof source === 'string'
      ? source
      : ((objectUrl = URL.createObjectURL(source)), objectUrl);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = srcUrl;
    });

    const scale = img.naturalWidth > 0 && img.naturalWidth < 1000 ? 2 : 1;
    const w = Math.min(1800, Math.max(1, Math.round(img.naturalWidth * scale)));
    const h = Math.min(1800, Math.max(1, Math.round(img.naturalHeight * scale)));
    const swapped = rotationDeg === 90 || rotationDeg === 270;

    const canvas = document.createElement('canvas');
    canvas.width = swapped ? h : w;
    canvas.height = swapped ? w : h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotationDeg * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const processed = preprocessRgbaPixels(imgData.data, canvas.width, canvas.height);
    imgData.data.set(processed);
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function countAlnum(text: string): number {
  return (text.match(/[A-Za-z0-9]/g) ?? []).length;
}

export interface OcrOptions {
  langPath?: string;
  onProgress?: (pct: number, status: string) => void;
  /** Optional custom preprocessor (e.g. sharp in Node benchmarks) */
  preprocessSource?: (
    source: string | File | Blob | Buffer,
    rotationDeg: 0 | 90 | 180 | 270
  ) => Promise<string | Buffer | null>;
  /** Set true to skip rotation retries for speed (default false) */
  skipRotationRetries?: boolean;
}

/**
 * Run 100% local in-browser (or Node) Tesseract.js OCR using self-hosted `eng.traineddata.gz`,
 * with grayscale + glare-suppressed contrast preprocessing and automatic 90°/270° rotation retries.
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

  const prepare = async (rot: 0 | 90 | 180 | 270): Promise<string | File | Blob | Buffer> => {
    if (options.preprocessSource) {
      const custom = await options.preprocessSource(imageSource, rot);
      if (custom) return custom;
    } else if (typeof imageSource === 'string' || imageSource instanceof Blob) {
      const browserPng = await preprocessImageInBrowser(imageSource, rot);
      if (browserPng) return browserPng;
    }
    return imageSource;
  };

  try {
    const pass0Src = await prepare(0);
    const res0 = await worker.recognize(pass0Src);
    let bestText = res0.data.text ?? '';

    // If first pass yields very little text (e.g. vertical blister strip), try 90° & 270°
    if (!options.skipRotationRetries && countAlnum(bestText) < 16) {
      const canRotate = Boolean(
        options.preprocessSource ||
          (typeof document !== 'undefined' &&
            (typeof imageSource === 'string' || imageSource instanceof Blob))
      );
      if (canRotate) {
        for (const rot of [90, 270] as const) {
          const rotSrc = await prepare(rot);
          const rotRes = await worker.recognize(rotSrc);
          const rotText = rotRes.data.text ?? '';
          if (countAlnum(rotText) > countAlnum(bestText)) {
            bestText = `${bestText}\n${rotText}`.trim();
          }
          if (countAlnum(bestText) >= 24) break;
        }
      }
    }

    return bestText;
  } finally {
    await worker.terminate();
  }
}
