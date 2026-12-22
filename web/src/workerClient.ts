import type { SwapRefusal } from './clinicalSafety';
import type { GuardrailProof } from './db';
import type { CaregiverAnswer } from './caregiverAsk';
import type { OcrBrandMatch } from './ocr';
import type {
  BrandSummary,
  ClashItem,
  CountryCode,
  FoodItem,
  GraphStats,
  NamedQueryPreset,
  PersonItem,
  PlaygroundMode,
  PlaygroundResult,
  SaferSwapItem,
  SubgraphData,
  TimetableResult,
} from './types';

export interface CheckCabinetResult {
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  elapsedMs: number;
}

export interface BootPayload {
  country: CountryCode;
  stats: GraphStats;
  foods: FoodItem[];
  people: PersonItem[];
  initialPerson: string;
  initialBrandKeys: string[];
  initialBrands: BrandSummary[];
  initialCheck: CheckCabinetResult;
  initialTimetable: TimetableResult;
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
  searchBrands(query: string, limit?: number): Promise<SearchBrandsResult>;
  listPeople(): Promise<PersonItem[]>;
  proveGuardrails(): Promise<GuardrailProof>;
  checkCabinet(brandKeys: string[], foodKeys: string[], person?: string): Promise<CheckCabinetResult>;
  buildDailyTimetable(personName: string, brandKeys: string[]): Promise<TimetableResult>;
  getNamedQueryPresets(): Promise<NamedQueryPreset[]>;
  runReadOnlyPlayground(
    cypher: string,
    params?: Record<string, unknown>,
    mode?: PlaygroundMode
  ): Promise<PlaygroundResult>;
  getCabinetSubgraph(brandKeys: string[], foodKeys: string[]): Promise<SubgraphData>;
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
    const worker = new Worker(new URL('./relateEngine.worker.ts', import.meta.url), {
      type: 'module',
    });

    let seq = 1;
    const pending = new Map<
      number,
      { resolve: (val: unknown) => void; reject: (err: Error) => void }
    >();

    worker.addEventListener('message', (evt: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const entry = pending.get(evt.data.id);
      if (!entry) return;
      pending.delete(evt.data.id);
      if (evt.data.ok) {
        entry.resolve(evt.data.result);
      } else {
        entry.reject(new Error(evt.data.error ?? 'Relate worker error'));
      }
    });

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

    const boot = await call<BootPayload>('boot', initialCountry);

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
      searchBrands: (query, limit = 8) => call<SearchBrandsResult>('searchBrands', query, limit),
      listPeople: () => call<PersonItem[]>('listPeople'),
      proveGuardrails: () => call<GuardrailProof>('proveGuardrails'),
      checkCabinet: (brandKeys, foodKeys, person) =>
        call<CheckCabinetResult>('checkCabinet', brandKeys, foodKeys, person),
      buildDailyTimetable: (personName, brandKeys) =>
        call<TimetableResult>('buildDailyTimetable', personName, brandKeys),
      getNamedQueryPresets: () => call<NamedQueryPreset[]>('getNamedQueryPresets'),
      runReadOnlyPlayground: (cypher, params = {}, mode = 'run') =>
        call<PlaygroundResult>('runReadOnlyPlayground', cypher, params, mode),
      getCabinetSubgraph: (brandKeys, foodKeys) =>
        call<SubgraphData>('getCabinetSubgraph', brandKeys, foodKeys),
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
