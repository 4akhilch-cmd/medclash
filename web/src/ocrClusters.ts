// Groups the names found in each reading by where they sit in the photo: one group per medicine.
import type { NameHit } from './ocrNameMatch';
import type { OcrBox, OcrReading } from './ocrTypes';

export interface Cluster {
  box: OcrBox;
  /** Hits over the same ink, best first. */
  hits: NameHit[];
}

export type ClusterPair = [Cluster | null, Cluster | null];

/** Below this a second name in the photo is noise rather than a second medicine. */
const SEPARATE_NAME_SCORE = 0.85;
const MIN_LETTERS = 4;

export function unionBox(boxes: OcrBox[]): OcrBox {
  return {
    x0: Math.min(...boxes.map((b) => b.x0)),
    y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)),
    y1: Math.max(...boxes.map((b) => b.y1)),
  };
}

function area(b: OcrBox): number {
  return Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
}

function overlaps(a: OcrBox, b: OcrBox): boolean {
  const shared = area({
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  });
  return shared > 0.3 * Math.min(area(a), area(b));
}

/** The printed name only: a strength printed on another line would stretch the box over unrelated ink. */
export function nameBox(hit: NameHit, reading: OcrReading): OcrBox {
  const words = hit.words.map((i) => reading.words[i]!);
  return unionBox(words.filter((w) => w.line === words[0]!.line).map((w) => w.box));
}

/** "Clopidogrel 75 mg" under "Plavix" is the ingredient line, not a second medicine. */
function isIngredientLine(hit: NameHit, clusters: Cluster[]): boolean {
  const first = hit.entry.parts.tokens[0] ?? '';
  return clusters.some((c) =>
    c.hits[0]!.entry.brand.ingredients.some((i) => i.name.toLowerCase().includes(first))
  );
}

/** Real brand names first, so that generic names are recognised as ingredient lines of those brands. */
function brandNamesFirst(hits: NameHit[]): NameHit[] {
  const isGeneric = (h: NameHit) =>
    h.entry.brand.ingredients.some((i) => i.name.toLowerCase().includes(h.entry.parts.tokens[0] ?? ''));
  return [...hits.filter((h) => !isGeneric(h)), ...hits.filter(isGeneric)];
}

export function clusterHits(hits: NameHit[], reading: OcrReading): Cluster[] {
  const clusters: Cluster[] = [];
  for (const hit of brandNamesFirst(hits)) {
    const box = nameBox(hit, reading);
    const home = clusters.find((c) => overlaps(c.box, box));
    if (home) {
      home.hits.push(hit);
      continue;
    }
    const separate = hit.score >= SEPARATE_NAME_SCORE && hit.entry.parts.letters.length >= MIN_LETTERS;
    if (clusters.length > 0 && !separate) continue;
    if (!isIngredientLine(hit, clusters)) clusters.push({ box, hits: [hit] });
  }
  return clusters;
}

function sameMedicine(a: Cluster, b: Cluster): boolean {
  return overlaps(a.box, b.box) || a.hits[0]!.entry.brand.key === b.hits[0]!.entry.brand.key;
}

export function pairClusters(first: Cluster[], second: Cluster[]): ClusterPair[] {
  const left = [...second];
  const pairs: ClusterPair[] = first.map((a) => {
    const at = left.findIndex((b) => sameMedicine(a, b));
    return [a, at === -1 ? null : left.splice(at, 1)[0]!];
  });
  return [...pairs, ...left.map((b): ClusterPair => [null, b])];
}
