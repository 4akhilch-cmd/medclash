// Decides, per medicine, whether two independent readings agree clearly enough to call it verified.
import { clusterHits, nameBox, pairClusters, type Cluster, type ClusterPair } from './ocrClusters';
import { lookAlikeScore } from './ocrLookAlikes';
import { findNames, type Catalogue, type CatalogueName, type NameHit } from './ocrNameMatch';
import type { OcrBox, OcrBrandMatch, OcrReading, StripReadings } from './ocrTypes';
import type { BrandSummary } from './types';

export type ScanState = 'verified' | 'confirm';

/** Why a medicine still needs a person to confirm it. */
export type ConfirmReason = 'oneReading' | 'disagree' | 'partial' | 'lookAlike' | 'faint' | 'ingredientOnly';

/** What one reading saw for one medicine. */
export interface PassEvidence {
  brand: BrandSummary;
  /** 1 means the full name and strength were read. */
  score: number;
  /** Lead over the closest other name in the catalogue. */
  margin: number;
  runnerUp: BrandSummary | null;
  text: string;
  confidence: number;
  box: OcrBox;
}

export interface ScannedMedicine {
  id: string;
  state: ScanState;
  reason: ConfirmReason | null;
  /** Up to three choices; for a verified medicine the first one is the match. */
  options: BrandSummary[];
  evidence: [PassEvidence | null, PassEvidence | null];
  ingredient?: string;
}

export const MIN_MARGIN = 0.08;
export const MIN_CONFIDENCE = 60;
const MAX_OPTIONS = 3;

/** Printed words closer together than most of a letter height leave no room for a hidden suffix. */
function isTightlyPrinted(hit: NameHit, reading: OcrReading): boolean {
  const words = hit.words.map((i) => reading.words[i]!);
  return words.slice(1).every((word, i) => {
    const before = words[i]!;
    const height = Math.max(1, before.box.y1 - before.box.y0);
    return word.line === before.line && word.box.x0 - before.box.x1 < 0.9 * height;
  });
}

function rankLookAlikes(hit: NameHit, reading: OcrReading, catalogue: Catalogue) {
  const tight = isTightlyPrinted(hit, reading);
  return catalogue.names
    .filter((n) => n.brand.key !== hit.entry.brand.key)
    .map((n) => ({ entry: n, score: lookAlikeScore(hit.entry.parts, n.parts, tight) }))
    .sort((a, b) => b.score - a.score || (b.entry.brand.popular ?? 0) - (a.entry.brand.popular ?? 0));
}

function toEvidence(cluster: Cluster | null, reading: OcrReading, catalogue: Catalogue): PassEvidence | null {
  const hit = cluster?.hits[0];
  if (!cluster || !hit) return null;
  const words = hit.words.map((i) => reading.words[i]!);
  const rival = cluster.hits[1];
  const lookAlike = rankLookAlikes(hit, reading, catalogue)[0];
  const rivalLeads = rival !== undefined && rival.score > (lookAlike?.score ?? 0);
  const runnerUp = rivalLeads ? { entry: rival.entry, score: rival.score } : lookAlike;
  return {
    brand: hit.entry.brand,
    score: hit.score,
    margin: hit.score - (runnerUp?.score ?? 0),
    runnerUp: runnerUp?.entry.brand ?? null,
    text: words.map((w) => w.text).join(' '),
    confidence: Math.round(Math.min(...words.map((w) => w.confidence))),
    box: nameBox(hit, reading),
  };
}

function confirmReason(a: PassEvidence | null, b: PassEvidence | null): ConfirmReason | null {
  if (!a || !b) return 'oneReading';
  if (a.brand.key !== b.brand.key) return 'disagree';
  if (a.score < 1 || b.score < 1) return 'partial';
  if (Math.min(a.margin, b.margin) < MIN_MARGIN) return 'lookAlike';
  return Math.min(a.confidence, b.confidence) < MIN_CONFIDENCE ? 'faint' : null;
}

/** Names from both readings first, then other strengths and look-alikes of the best one. */
function topOptions(pair: ClusterPair, scan: ScanInput): BrandSummary[] {
  const hits = pair.flatMap((c) => c?.hits ?? []).sort((a, b) => b.score - a.score);
  const best = hits[0]!;
  const reading = scan.strip.readings[pair[0]?.hits.includes(best) ? 0 : 1];
  const sameFamily = (n: CatalogueName) => n.parts.tokens[0] === best.entry.parts.tokens[0];
  const alike = rankLookAlikes(best, reading, scan.catalogue).map((r) => r.entry);
  const ordered = [best.entry, ...hits.map((h) => h.entry), ...alike.filter(sameFamily), ...alike];
  return [...new Map(ordered.map((e) => [e.brand.key, e.brand])).values()].slice(0, MAX_OPTIONS);
}

export interface ScanInput {
  strip: StripReadings;
  /** Graph search results for each reading, looked up separately. */
  matches: [OcrBrandMatch[], OcrBrandMatch[]];
  catalogue: Catalogue;
}

/** Only an ingredient was readable: offer brands that contain it, never pick one. */
function ingredientFallback({ matches }: ScanInput): ScannedMedicine[] {
  const ingHits = matches
    .flat()
    .filter((m) => m.matchKind === 'ingredient' && m.matchedIngredient)
    .sort((a, b) => b.score - a.score);
  const hit = ingHits[0];
  if (!hit) return [];
  return [
    {
      id: `ingredient-${hit.matchedIngredient}`,
      state: 'confirm',
      reason: 'ingredientOnly',
      options: (hit.alternatives ?? [hit.brand]).slice(0, MAX_OPTIONS),
      evidence: [null, null],
      ingredient: hit.matchedIngredient,
    },
  ];
}

function hasStrongIngredientOverride(pairs: ClusterPair[], matches: ScanInput['matches']): boolean {
  const allWeakSingle = pairs.every(
    ([a, b]) => (!a || !b) && Math.max(a?.hits[0]?.score ?? 0, b?.hits[0]?.score ?? 0) < 0.9
  );
  if (!allWeakSingle) return false;
  const ing0 = new Set(
    matches[0].filter((m) => m.matchKind === 'ingredient' && m.score >= 0.92).map((m) => m.matchedIngredient)
  );
  return matches[1].some(
    (m) => m.matchKind === 'ingredient' && m.score >= 0.92 && ing0.has(m.matchedIngredient)
  );
}

/** One entry per medicine in the photo; an empty list means the photo could not be read. */
export function judgeScan(scan: ScanInput): ScannedMedicine[] {
  const { strip, matches, catalogue } = scan;
  const clustersOf = (pass: 0 | 1) => {
    const searched = new Set(matches[pass].filter((m) => m.matchKind === 'brand').map((m) => m.brand.key));
    return clusterHits(findNames(strip.readings[pass], catalogue, searched), strip.readings[pass]);
  };
  const pairs = pairClusters(clustersOf(0), clustersOf(1));
  if (pairs.length === 0 || hasStrongIngredientOverride(pairs, matches)) return ingredientFallback(scan);
  return pairs.map((pair) => {
    const a = toEvidence(pair[0], strip.readings[0], catalogue);
    const b = toEvidence(pair[1], strip.readings[1], catalogue);
    const reason = confirmReason(a, b);
    return {
      id: `${(a ?? b)!.brand.key}-${(a ?? b)!.box.y0}`,
      state: reason ? 'confirm' : 'verified',
      reason,
      options: topOptions(pair, scan),
      evidence: [a, b],
    };
  });
}
