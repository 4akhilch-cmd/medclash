/// <reference lib="webworker" />
import { askCaregiverInBrowser } from './caregiverAsk';
import { bootBrowserDb, type MedClashDb } from './db';
import { hydrateExtKeys, searchCombinedBrands, searchExtOnly } from './extHydrate';
import type { LabelFound } from './labelLookup';
import { extractBrandCandidatesFromText } from './ocr';
import type { CountryCode } from './types';

let activeCountry: CountryCode = 'in';
let dbInstance: MedClashDb | null = null;

async function ensureDb(
  country: CountryCode = activeCountry,
  onProgress?: (stage: 'wasm' | 'data') => void,
  preloaded?: { wasmModule?: WebAssembly.Module; seedCypher?: string }
): Promise<MedClashDb> {
  if (!dbInstance || activeCountry !== country) {
    activeCountry = country;
    dbInstance = await bootBrowserDb(country, onProgress, preloaded);
  }
  return dbInstance;
}

const vecPromises = new WeakMap<MedClashDb, Promise<void>>();

function ensureSearchReady(db: MedClashDb): Promise<void> {
  if (!db.needsVectorLoad()) {
    db.ensureSearchIndexes();
    return Promise.resolve();
  }
  let p = vecPromises.get(db);
  if (!p) {
    p = fetch(db.vecUrl!)
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (text) db.applyVectorScript(text);
        db.ensureSearchIndexes();
      })
      .catch(() => {
        db.ensureSearchIndexes();
      });
    vecPromises.set(db, p);
  }
  return p;
}

function buildBootPayload(db: MedClashDb, country: CountryCode) {
  const foods = db.listFoods();
  const meals = db.listMeals();
  const people = db.listPeople();
  // Mom shows the clearest case in both packs: one ingredient in two brands, over the daily limit.
  const defaultPerson =
    people.find((p) => p.name === 'Mom') ??
    people[0] ??
    null;
  const initialBrandKeys = defaultPerson ? defaultPerson.brands.map((b) => b.key) : [];
  const initialBrands = db.getBrandsByKeys(initialBrandKeys);
  const initialCheck = db.checkCabinet(initialBrandKeys, [], defaultPerson?.name);
  return {
    country,
    stats: db.stats,
    foods,
    meals,
    people,
    initialPerson: defaultPerson?.name ?? 'Custom',
    initialBrandKeys,
    initialBrands,
    initialCheck,
    initialTimetable: null,
  };
}

self.onmessage = async (event: MessageEvent<{ id: number; method: string; args?: unknown[] }>) => {
  const { id, method, args = [] } = event.data;
  try {
    let result: unknown;

    if (method === 'boot' || method === 'switchCountry') {
      const requested = (args[0] as CountryCode | undefined) ?? activeCountry;
      const wasmModule = args[1] as WebAssembly.Module | undefined;
      const seedCypher = args[2] as string | undefined;
      const emit = (stage: 'wasm' | 'data' | 'check') => self.postMessage({ progress: stage });
      const db = await ensureDb(requested, emit, { wasmModule, seedCypher });
      emit('check');
      result = buildBootPayload(db, requested);
      self.postMessage({ id, ok: true, result: localizeForCountry(result, requested) });
      // Load search vectors and indexes once the first result is on screen; an earlier search prepares them itself.
      setTimeout(() => void ensureSearchReady(db), 2500);
      return;
    }

    const db = await ensureDb();

    switch (method) {
      case 'buildDailyTimetable': {
        const brandKeys = args[1] as string[];
        await hydrateExtKeys(db, activeCountry, brandKeys);
        result = db.buildDailyTimetable(args[0] as string, brandKeys);
        break;
      }
      case 'getNamedQueryPresets':
        result = db.getNamedQueryPresets();
        break;
      case 'runReadOnlyPlayground': {
        const cypher = args[0] as string;
        if (/\b(SEARCH|FULLTEXT)\b/i.test(cypher)) await ensureSearchReady(db);
        result = db.runReadOnlyPlayground(
          cypher,
          (args[1] as Record<string, unknown> | undefined) ?? {},
          (args[2] as 'run' | 'explain' | 'profile' | undefined) ?? 'run'
        );
        break;
      }
      case 'getAllBrands':
        result = db.getAllBrands();
        break;
      case 'getBrandsByKeys': {
        const keys = args[0] as string[];
        await hydrateExtKeys(db, activeCountry, keys);
        result = db.getBrandsByKeys(keys);
        break;
      }
      case 'ensureExtBrands':
        result = await hydrateExtKeys(db, activeCountry, args[0] as string[]);
        break;
      case 'previewLiveFdaLabel':
        result = db.previewLiveFdaLabel(args[0] as string, args[1] as LabelFound);
        break;
      case 'addLiveFdaBrand':
        result = db.addLiveFdaBrand(args[0] as string, args[1] as LabelFound);
        break;
      case 'searchExtBrands':
        result = await searchExtOnly(db, activeCountry, args[0] as string, args[1] as number | undefined);
        break;
      case 'searchBrands':
        await ensureSearchReady(db);
        result = db.searchBrands(args[0] as string, args[1] as number | undefined);
        break;
      case 'findCloseBrands':
        await ensureSearchReady(db);
        result = await searchCombinedBrands(db, activeCountry, args[0] as string, args[1] as number | undefined);
        break;
      case 'listFoods':
        result = db.listFoods();
        break;
      case 'proveGuardrails':
        result = db.proveGuardrails();
        break;
      case 'listPeople':
        result = db.listPeople();
        break;
      case 'checkCabinet': {
        const brandKeys = args[0] as string[];
        const hyd = await hydrateExtKeys(db, activeCountry, brandKeys);
        if (hyd.failed.length > 0) {
          throw new Error(`Could not load: ${hyd.failed.map((f) => f.label).join(', ')}`);
        }
        result = db.checkCabinet(
          brandKeys,
          args[1] as string[],
          args[2] as string | undefined,
          args[3] as Record<string, number | null> | undefined
        );
        break;
      }
      case 'getCabinetSubgraph': {
        const brandKeys = args[0] as string[];
        await hydrateExtKeys(db, activeCountry, brandKeys);
        result = db.getCabinetSubgraph(brandKeys, args[1] as string[], (args[2] as string[] | undefined) ?? []);
        break;
      }
      case 'expandNodeNeighbours':
        result = db.expandNodeNeighbours(args[0] as string, args[1] as string);
        break;
      case 'extractOcrBrands':
        result = extractBrandCandidatesFromText(
          args[0] as string,
          db,
          (args[1] as number | undefined) ?? 5
        );
        break;
      case 'askCaregiver':
        result = askCaregiverInBrowser(args[0] as string, db);
        break;
      case 'recordPersonTakes': {
        const brandKey = args[1] as string;
        await hydrateExtKeys(db, activeCountry, [brandKey]);
        result = db.recordPersonTakes(
          args[0] as string,
          brandKey,
          args[2] as string | undefined,
          args[3] as string | undefined
        );
        break;
      }
      case 'exportHouseholdCypher':
        result = db.exportHouseholdCypher();
        break;
      default:
        throw new Error(`Unknown worker method: ${method}`);
    }

    self.postMessage({ id, ok: true, result: localizeForCountry(result, activeCountry) });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};

/** US packs say "Acetaminophen", the name on every US label; India keeps "Paracetamol". */
export function localizeForCountry<T>(value: T, country: CountryCode): T {
  if (country !== 'us') return value;
  const fix = (s: string) => s.replace(/(?<!\()\bParacetamol\b(?! \()/g, 'Acetaminophen');
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return fix(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = walk(x);
      return out;
    }
    return v;
  };
  return walk(value) as T;
}
