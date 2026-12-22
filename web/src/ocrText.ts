// Text helpers shared by the brand and ingredient matchers: OCR repair, stopwords and string distance.

export const PACKAGING_STOPWORDS = new Set([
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

export function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function alphaOnly(s: string): string {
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
  for (let i = 0; i <= s.length - 3; i++) set.add(s.slice(i, i + 3));
  return set;
}

export function trigramOverlap(a: string, b: string): number {
  const ta = charTrigrams(a);
  const tb = charTrigrams(b);
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return shared / Math.max(1, Math.min(ta.size, tb.size));
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    prev = curr;
  }
  return prev[b.length]!;
}
