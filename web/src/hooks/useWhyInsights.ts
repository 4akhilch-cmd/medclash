// Hook & source-link builder for the Why tab right column (checkCabinet + recorded AI reconciliation + labelled source deduplication).
import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { BrainLoad } from '../brainLoad';
import type { Lang } from '../i18n';
import type { ClashCardStrings } from '../i18n/clashCard';
import type { MapStrings } from '../i18n/medicineMap';
import { uncheckedPairs } from '../pairMatrix';
import { askLiveSecondOpinion, findRecording, RECORDINGS_URL } from '../secondOpinionClient';
import { formatBrandsForAi } from '../secondOpinionNames';
import { reconcile, type Reconciliation } from '../secondOpinionReconcile';
import type { TripleRisk } from '../tripleRisk';
import type { BrandSummary, ClashItem, SubgraphData } from '../types';
import type { CheckCabinetResult, MedClashWorkerClient } from '../workerClient';
import { formatSourceTitle } from '../components/ClashSources';

export interface RecordedAiMeta {
  model: string;
  recordedAt: string;
}

export type WhyLiveStatus = 'idle' | 'loading' | 'live' | 'unavailable';

export interface WhyInsights {
  /** The cabinet this answer is for; null until the graph has answered. Waiting must never read as "no clash". */
  forKey: string | null;
  hasGroupRisk: boolean;
  clashes: ClashItem[];
  triple?: TripleRisk | null;
  brain?: BrainLoad | null;
  gapCount: number;
  reconciliation: Reconciliation | null;
  recordedMeta?: RecordedAiMeta | null;
  liveModel?: string | null;
  liveStatus?: WhyLiveStatus;
  runLive?: () => void;
}

export interface WhySourceLink {
  url: string;
  label: string;
}

export const EMPTY_INSIGHTS: WhyInsights = {
  forKey: null,
  hasGroupRisk: false,
  clashes: [],
  triple: null,
  brain: null,
  gapCount: 0,
  reconciliation: null,
  recordedMeta: null,
  liveModel: null,
  liveStatus: 'idle',
};

function buildCabinetItems(brands: BrandSummary[], foodKeys: string[], foodNames: string[]) {
  return [
    ...brands.map((b) => ({ key: `b:${b.key}`, name: b.name })),
    ...foodKeys.map((k, i) => ({ key: `f:${k}`, name: foodNames[i] ?? k })),
  ];
}

async function fetchRecordedReconciliation(
  db: MedClashWorkerClient,
  brands: BrandSummary[],
  foodKeys: string[],
  foodNames: string[],
  clashes: ClashItem[]
): Promise<{ rec: Reconciliation; meta: RecordedAiMeta } | null> {
  try {
    const res = await fetch(RECORDINGS_URL);
    if (!res.ok) return null;
    const hit = findRecording(await res.json(), {
      country: db.country,
      brands: brands.map((b) => b.name),
      foods: foodNames,
    });
    if (!hit || hit.kind !== 'recorded') return null;
    const items = buildCabinetItems(brands, foodKeys, foodNames);
    return {
      rec: reconcile(hit.opinion.concerns, clashes, items),
      meta: { model: hit.opinion.model, recordedAt: hit.recordedAt },
    };
  } catch {
    return null;
  }
}

function buildAnswered(cabinetKey: string, check: CheckCabinetResult, brands: BrandSummary[]): WhyInsights {
  const gaps = uncheckedPairs(brands, check.clashes, check.swapRefusal ?? null);
  return {
    forKey: cabinetKey,
    hasGroupRisk: Boolean(check.triple || check.brain),
    clashes: check.clashes,
    triple: check.triple ?? null,
    brain: check.brain ?? null,
    gapCount: gaps.length,
    reconciliation: null,
    recordedMeta: null,
    liveModel: null,
    liveStatus: 'idle',
  };
}

function applyLiveOutcome(
  prev: WhyInsights,
  cabinetKey: string,
  brands: BrandSummary[],
  foodKeys: string[],
  foods: string[],
  outcome: Awaited<ReturnType<typeof askLiveSecondOpinion>>
): WhyInsights {
  if (prev.forKey !== cabinetKey) return prev;
  if (outcome.kind !== 'live') return { ...prev, liveStatus: 'unavailable' };
  const items = buildCabinetItems(brands, foodKeys, foods);
  return {
    ...prev,
    reconciliation: reconcile(outcome.opinion.concerns, prev.clashes, items),
    recordedMeta: null,
    liveModel: outcome.opinion.model,
    liveStatus: 'live',
  };
}

function useLiveWhyRunner(
  db: MedClashWorkerClient,
  lang: Lang,
  foodKeys: string[],
  cabinetKey: string,
  brandsRef: RefObject<BrandSummary[]>,
  foodNamesRef: RefObject<string[]>,
  liveAbortRef: RefObject<AbortController | null>,
  setInsights: Dispatch<SetStateAction<WhyInsights>>
) {
  return useCallback(() => {
    const brands = brandsRef.current;
    if (brands.length === 0) return;
    liveAbortRef.current?.abort();
    const ctrl = new AbortController();
    liveAbortRef.current = ctrl;
    const foods = foodNamesRef.current;
    setInsights((prev) => (prev.forKey === cabinetKey ? { ...prev, liveStatus: 'loading' } : prev));
    void askLiveSecondOpinion(
      { country: db.country, lang, brands: formatBrandsForAi(brands), foods },
      { signal: ctrl.signal }
    ).then((outcome) => {
      if (!ctrl.signal.aborted) {
        setInsights((prev) => applyLiveOutcome(prev, cabinetKey, brands, foodKeys, foods, outcome));
      }
    });
  }, [db.country, lang, foodKeys, cabinetKey, brandsRef, foodNamesRef, liveAbortRef, setInsights]);
}

export function useWhyInsights(
  db: MedClashWorkerClient,
  brandKeys: string[],
  foodKeys: string[],
  data: SubgraphData,
  lang: Lang = 'en'
): WhyInsights {
  const [insights, setInsights] = useState<WhyInsights>(EMPTY_INSIGHTS);
  const cabinetKey = [...brandKeys, '|', ...foodKeys].join(',');
  const foodNamesRef = useRef<string[]>([]);
  const brandsRef = useRef<BrandSummary[]>([]);
  const liveAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    foodNamesRef.current = data.nodes.filter((n) => n.label === 'Food').map((n) => n.name);
  }, [data.nodes]);

  const abortLive = useCallback(() => {
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
  }, []);

  useEffect(() => {
    if (brandKeys.length === 0) return;
    let cancelled = false;
    abortLive();
    void Promise.all([db.checkCabinet(brandKeys, foodKeys), db.getBrandsByKeys(brandKeys)]).then(
      async ([check, brands]: [CheckCabinetResult, BrandSummary[]]) => {
        if (cancelled) return;
        brandsRef.current = brands;
        const answered = buildAnswered(cabinetKey, check, brands);
        setInsights((prev) => (prev.forKey === cabinetKey ? prev : answered));
        const recorded = await fetchRecordedReconciliation(db, brands, foodKeys, foodNamesRef.current, check.clashes);
        if (!cancelled && recorded) {
          setInsights({ ...answered, reconciliation: recorded.rec, recordedMeta: recorded.meta });
        }
      }
    );
    return () => {
      cancelled = true;
      abortLive();
    };
  }, [db, brandKeys, foodKeys, cabinetKey, abortLive]);

  const runLive = useLiveWhyRunner(db, lang, foodKeys, cabinetKey, brandsRef, foodNamesRef, liveAbortRef, setInsights);
  return insights.forKey === cabinetKey ? { ...insights, runLive } : EMPTY_INSIGHTS;
}

function clashSubject(clash: ClashItem): string {
  const fromBrands = [...new Set(clash.brands.filter(Boolean))].slice(0, 2);
  if (fromBrands.length > 0) return fromBrands.join(' + ');
  const fromPath = [
    ...new Set(
      clash.path
        .filter((step): step is Extract<typeof step, { label: string }> => 'label' in step && (step.label === 'Brand' || step.label === 'Ingredient'))
        .map((step) => step.name)
        .filter(Boolean)
    ),
  ].slice(0, 2);
  return fromPath.join(' + ');
}

/** Builds deduplicated source buttons labelled with the medicine or ingredient they belong to. */
export function buildWhySources(
  clashes: readonly ClashItem[],
  s: MapStrings,
  sourceTitles: ClashCardStrings['sourceTitles']
): WhySourceLink[] {
  const seenUrls = new Set<string>();
  const seenLabels = new Set<string>();
  const out: WhySourceLink[] = [];
  for (const clash of clashes) {
    const url = clash.source;
    if (!/^https?:\/\//i.test(url) || !URL.canParse(url) || seenUrls.has(url)) continue;
    const subject = clashSubject(clash);
    const label = s.seeSourceFor(subject, formatSourceTitle(url, sourceTitles));
    const key = label.toLowerCase();
    if (seenLabels.has(key)) continue;
    seenUrls.add(url);
    seenLabels.add(key);
    out.push({ url, label });
  }
  return out;
}
