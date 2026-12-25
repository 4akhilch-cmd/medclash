import wasmUrl from '@relate/relate-wasm/relate_bg.wasm?url';
import type { TripleRisk } from './tripleRisk';
import type { BrainLoad } from './brainLoad';
import type { NutrientTotals } from './nutrientTotals';
import type { DoseMap } from './doseOverrides';
import {
  computeBootPercent,
  INITIAL_BOOT_PROGRESS,
  type BootProgress,
  type BootStage,
} from './bootPreview';
import { compileWasmWithProgress } from './wasmStream';
import type { SwapRefusal } from './clinicalSafety';
import type { GuardrailProof } from './db';
import type { EnsureExtBrandsResult } from './brandsExt';
import type { CaregiverAnswer } from './caregiverAsk';
import type { LabelFound } from './labelLookup';
import type { LiveFdaBrandPlan } from './liveFormulary';
import type { OcrBrandMatch } from './ocr';
import type { BrandSummary, ClashItem, CountryCode, FoodItem, MealItem, GraphStats, NamedQueryPreset, PersonItem, PlaygroundMode, PlaygroundResult, SaferSwapItem, SubgraphData, TimetableResult } from './types';

export interface CheckCabinetResult {
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  triple?: TripleRisk | null;
  brain?: BrainLoad | null;
  nutrients?: NutrientTotals;
  elapsedMs: number;
}

export interface BootPayload {
  country: CountryCode;
  stats: GraphStats;
  foods: FoodItem[];
  meals: MealItem[];
  people: PersonItem[];
  initialPerson: string;
  initialBrandKeys: string[];
  initialBrands: BrandSummary[];
  initialCheck: CheckCabinetResult;
  initialTimetable: TimetableResult | null;
}

export interface SearchBrandsResult {
  results: BrandSummary[];
  cypher: string;
  querySource: string;
  vectorPreview: number[];
}

export interface MedClashWorkerClient {
  country: CountryCode;
  stats: GraphStats;
  switchCountry(country: CountryCode): Promise<BootPayload>;
  getAllBrands(): Promise<BrandSummary[]>;
  getBrandsByKeys(keys: string[]): Promise<BrandSummary[]>;
  ensureExtBrands(keys: string[]): Promise<EnsureExtBrandsResult>;
  previewLiveFdaLabel(typedName: string, label: LabelFound): Promise<LiveFdaBrandPlan>;
  addLiveFdaBrand(typedName: string, label: LabelFound): Promise<BrandSummary>;
  searchExtBrands(query: string, limit?: number): Promise<BrandSummary[]>;
  searchBrands(query: string, limit?: number): Promise<SearchBrandsResult>;
  findCloseBrands(query: string, limit?: number): Promise<BrandSummary[]>;
  listPeople(): Promise<PersonItem[]>;
  proveGuardrails(): Promise<GuardrailProof>;
  checkCabinet(brandKeys: string[], foodKeys: string[], person?: string, dosesByKey?: DoseMap): Promise<CheckCabinetResult>;
  buildDailyTimetable(personName: string, brandKeys: string[]): Promise<TimetableResult>;
  getNamedQueryPresets(): Promise<NamedQueryPreset[]>;
  runReadOnlyPlayground(
    cypher: string,
    params?: Record<string, unknown>,
    mode?: PlaygroundMode
  ): Promise<PlaygroundResult>;
  getCabinetSubgraph(brandKeys: string[], foodKeys: string[], mealKeys?: string[]): Promise<SubgraphData>;
  expandNodeNeighbours(label: string, name: string): Promise<SubgraphData>;
  extractOcrBrands(ocrText: string, maxMatches?: number): Promise<OcrBrandMatch[]>;
  askCaregiver(question: string): Promise<CaregiverAnswer>;
  recordPersonTakes(
    person: string,
    brandKey: string,
    dose?: string,
    since?: string
  ): Promise<{ person: string; brandKey: string }>;
  exportHouseholdCypher(): Promise<string>;
}

let cachedBoot: Promise<{ client: MedClashWorkerClient; boot: BootPayload }> | null = null;
let currentProgress: BootProgress = INITIAL_BOOT_PROGRESS;
const stageListeners = new Set<(stage: BootStage) => void>();
const progressListeners = new Set<(progress: BootProgress) => void>();

function emitProgress(next: BootProgress): void {
  const stageChanged = next.stage !== currentProgress.stage;
  currentProgress = next;
  if (stageChanged) {
    for (const fn of stageListeners) fn(next.stage);
  }
  for (const fn of progressListeners) fn(next);
}

/** Subscribes to real worker boot stage updates (`wasm` -> `data` -> `check`). */
export function subscribeBootStage(listener: (stage: BootStage) => void): () => void {
  listener(currentProgress.stage);
  stageListeners.add(listener);
  return () => stageListeners.delete(listener);
}

/** Subscribes to real WASM download + worker boot progress (`percent`, bytes, stage). */
export function subscribeBootProgress(listener: (progress: BootProgress) => void): () => void {
  listener(currentProgress);
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
}

function compilePreloadedWasm(): Promise<WebAssembly.Module | undefined> {
  const expected = typeof __MEDCLASH_WASM_RAW_BYTES__ === 'number' ? __MEDCLASH_WASM_RAW_BYTES__ : 0;
  return compileWasmWithProgress(wasmUrl, expected, (loadedBytes, totalBytes) => {
    if (currentProgress.stage !== 'wasm') return;
    emitProgress({
      stage: 'wasm',
      loadedBytes,
      totalBytes,
      percent: computeBootPercent('wasm', loadedBytes, totalBytes),
    });
  });
}

async function fetchInitialSeed(country: CountryCode): Promise<string | undefined> {
  try {
    const res = await fetch(`/packs/${country}-seed.txt`);
    return res.ok ? await res.text() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Boot Relate WASM + knowledge graph inside a dedicated Web Worker so all
 * WASM compilation, Cypher execution, and multi-hop traversals stay 100% off
 * the main UI thread (0 ms main-thread TBT).
 */
export function bootWorkerClient(
  initialCountry: CountryCode = 'in'
): Promise<{ client: MedClashWorkerClient; boot: BootPayload }> {
  if (cachedBoot) return cachedBoot;

  cachedBoot = (async () => {
    // Consume the <link rel="preload"> WASM fetch in the window context so the worker never fetches it twice.
    const wasmModulePromise = compilePreloadedWasm();
    const seedCypherPromise = fetchInitialSeed(initialCountry);
    const worker = new Worker(new URL('./relateEngine.worker.ts', import.meta.url), {
      type: 'module',
    });

    let seq = 1;
    const pending = new Map<
      number,
      { resolve: (val: unknown) => void; reject: (err: Error) => void }
    >();

    worker.addEventListener(
      'message',
      (evt: MessageEvent<{ id?: number; ok?: boolean; result?: unknown; error?: string; progress?: BootStage }>) => {
        if (evt.data.progress) {
          const stage = evt.data.progress;
          const { loadedBytes, totalBytes } = currentProgress;
          emitProgress({ stage, loadedBytes, totalBytes, percent: computeBootPercent(stage, loadedBytes, totalBytes) });
          return;
        }
        const entry = evt.data.id !== undefined ? pending.get(evt.data.id) : undefined;
        if (!entry) return;
        pending.delete(evt.data.id!);
        if (evt.data.ok) {
          entry.resolve(evt.data.result);
        } else {
          entry.reject(new Error(evt.data.error ?? 'Relate worker error'));
        }
      }
    );

    worker.addEventListener('error', (evt) => {
      const err = new Error(evt.message || 'Relate engine worker crashed');
      for (const entry of pending.values()) entry.reject(err);
      pending.clear();
    });

    const call = <T>(method: string, ...args: unknown[]): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const id = seq++;
        pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
        worker.postMessage({ id, method, args });
      });

    const [wasmModule, seedCypher] = await Promise.all([wasmModulePromise, seedCypherPromise]);
    const boot = await call<BootPayload>('boot', initialCountry, wasmModule, seedCypher);

    const client: MedClashWorkerClient = {
      country: boot.country,
      stats: boot.stats,
      switchCountry: async (nextCountry: CountryCode) => {
        const nextBoot = await call<BootPayload>('switchCountry', nextCountry);
        client.country = nextBoot.country;
        client.stats = nextBoot.stats;
        return nextBoot;
      },
      getAllBrands: () => call<BrandSummary[]>('getAllBrands'),
      getBrandsByKeys: (keys) => call<BrandSummary[]>('getBrandsByKeys', keys),
      ensureExtBrands: (keys) => call<EnsureExtBrandsResult>('ensureExtBrands', keys),
      previewLiveFdaLabel: (typedName, label) => call<LiveFdaBrandPlan>('previewLiveFdaLabel', typedName, label),
      addLiveFdaBrand: (typedName, label) => call<BrandSummary>('addLiveFdaBrand', typedName, label),
      searchExtBrands: (query, limit = 8) => call<BrandSummary[]>('searchExtBrands', query, limit),
      findCloseBrands: (query, limit = 8) => call<BrandSummary[]>('findCloseBrands', query, limit),
      searchBrands: (query, limit = 8) => call<SearchBrandsResult>('searchBrands', query, limit),
      listPeople: () => call<PersonItem[]>('listPeople'),
      proveGuardrails: () => call<GuardrailProof>('proveGuardrails'),
      checkCabinet: (brandKeys, foodKeys, person, dosesByKey) =>
        call<CheckCabinetResult>('checkCabinet', brandKeys, foodKeys, person, dosesByKey),
      buildDailyTimetable: (personName, brandKeys) =>
        call<TimetableResult>('buildDailyTimetable', personName, brandKeys),
      getNamedQueryPresets: () => call<NamedQueryPreset[]>('getNamedQueryPresets'),
      runReadOnlyPlayground: (cypher, params = {}, mode = 'run') =>
        call<PlaygroundResult>('runReadOnlyPlayground', cypher, params, mode),
      getCabinetSubgraph: (brandKeys, foodKeys, mealKeys) =>
        call<SubgraphData>('getCabinetSubgraph', brandKeys, foodKeys, mealKeys),
      expandNodeNeighbours: (label, name) =>
        call<SubgraphData>('expandNodeNeighbours', label, name),
      extractOcrBrands: (ocrText, maxMatches = 5) =>
        call<OcrBrandMatch[]>('extractOcrBrands', ocrText, maxMatches),
      askCaregiver: (question) => call<CaregiverAnswer>('askCaregiver', question),
      recordPersonTakes: (person, brandKey, dose, since) =>
        call<{ person: string; brandKey: string }>('recordPersonTakes', person, brandKey, dose, since),
      exportHouseholdCypher: () => call<string>('exportHouseholdCypher'),
    };

    return { client, boot };
  })();

  return cachedBoot;
}
