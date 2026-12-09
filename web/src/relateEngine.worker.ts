/// <reference lib="webworker" />
import { askCaregiverInBrowser } from './caregiverAsk';
import { bootBrowserDb, type MedClashDb } from './db';
import { extractBrandCandidatesFromText } from './ocr';

let dbInstance: MedClashDb | null = null;

async function ensureDb(): Promise<MedClashDb> {
  if (!dbInstance) {
    dbInstance = await bootBrowserDb();
  }
  return dbInstance;
}

self.onmessage = async (event: MessageEvent<{ id: number; method: string; args?: unknown[] }>) => {
  const { id, method, args = [] } = event.data;
  try {
    const db = await ensureDb();
    let result: unknown;

    switch (method) {
      case 'boot': {
        const foods = db.listFoods();
        const people = db.listPeople();
        const defaultPerson = people.find((p) => p.name === 'Grandpa') ?? people[0] ?? null;
        const initialBrandKeys = defaultPerson ? defaultPerson.brands.map((b) => b.key) : [];
        const initialBrands = db.getBrandsByKeys(initialBrandKeys);
        const initialCheck = db.checkCabinet(initialBrandKeys, []);
        const initialTimetable = db.buildDailyTimetable(
          defaultPerson?.name ?? '',
          initialBrandKeys
        );
        result = {
          stats: db.stats,
          foods,
          people,
          initialPerson: defaultPerson?.name ?? 'Custom',
          initialBrandKeys,
          initialBrands,
          initialCheck,
          initialTimetable,
        };
        break;
      }
      case 'buildDailyTimetable':
        result = db.buildDailyTimetable(args[0] as string, args[1] as string[]);
        break;
      case 'getNamedQueryPresets':
        result = db.getNamedQueryPresets();
        break;
      case 'runReadOnlyPlayground':
        result = db.runReadOnlyPlayground(
          args[0] as string,
          (args[1] as Record<string, unknown> | undefined) ?? {},
          (args[2] as 'run' | 'explain' | 'profile' | undefined) ?? 'run'
        );
        break;
      case 'getAllBrands':
        result = db.getAllBrands();
        break;
      case 'getBrandsByKeys':
        result = db.getBrandsByKeys(args[0] as string[]);
        break;
      case 'searchBrands':
        result = db.searchBrands(args[0] as string, args[1] as number | undefined);
        break;
      case 'listFoods':
        result = db.listFoods();
        break;
      case 'listPeople':
        result = db.listPeople();
        break;
      case 'checkCabinet':
        result = db.checkCabinet(args[0] as string[], args[1] as string[]);
        break;
      case 'getCabinetSubgraph':
        result = db.getCabinetSubgraph(args[0] as string[], args[1] as string[]);
        break;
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
      case 'recordPersonTakes':
        result = db.recordPersonTakes(
          args[0] as string,
          args[1] as string,
          args[2] as string | undefined,
          args[3] as string | undefined
        );
        break;
      case 'exportHouseholdCypher':
        result = db.exportHouseholdCypher();
        break;
      default:
        throw new Error(`Unknown worker method: ${method}`);
    }

    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
