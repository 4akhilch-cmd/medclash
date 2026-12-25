import init, { initSync, RelateDb } from '@relate/relate-wasm';
import {
  COUNTRY_PACKS,
  CYPHER_SOURCE,
  EXPORT_STATS,
  GRAPH_CYPHER,
  HAS_REAL_DATA,
  QUERY_SOURCES,
  SHARED_QUERIES,
} from 'virtual:medclash-assets';
import { FALLBACK_QUERIES } from './fallbackQueries';
import { closestByName, isCloseName } from './closeName';
import { solveTimetableFromRows, type TimetableQueryRow } from './timetable';
import { normalizeBrandKey, trigramVector } from './trigram';
import { normaliseQuery } from './nameNormalise';
import { batchSeedStatements, splitBrandVectors } from './seedBatch';
import { buildTripleRisk, type TripleRisk } from './tripleRisk';
import { buildBrainLoad, type BrainLoad } from './brainLoad';
import { buildNutrientTotals, EMPTY_NUTRIENT_TOTALS, type NutrientTotals } from './nutrientTotals';
import type { DoseMap } from './doseOverrides';
import { buildSwapRefusal, type SwapRefusal } from './clinicalSafety';
import {
  extBrandSourceValue,
  extSourceFromBrandSource,
  extSourceIdFromBrandSource,
  type ExtBrandRecord,
} from './brandsExt';
import { KNOWN_INGREDIENTS_CYPHER, tagCoverage } from './coverageQuery';
import type { LabelFound } from './labelLookup';
import { liveBrandSourceValue, mapLabelToGraph, type LiveFdaBrandPlan } from './liveFormulary';
import type {
  BlockedEscapeDirection,
  BrandSummary,
  ClashItem,
  CountryCode,
  FoodItem,
  MealItem,
  GraphStats,
  IngredientBrandGroup,
  NamedQueryPreset,
  PathStep,
  PersonItem,
  PlaygroundMode,
  PlaygroundResult,
  QueryTelemetry,
  SaferSwapItem,
  SubgraphData,
  TimetableResult,
} from './types';

export const RELATE_WASM_OPTIONS = {
  maxTraversalDepth: 6,
  logicalGraphSizeLimit: 64 * 1024 * 1024,
} as const;

interface PlanNode {
  operator?: string;
  details?: string;
  children?: PlanNode[];
}

export interface WireEnvelope {
  columns: string[];
  rows: Record<string, unknown>[];
  stats?: Record<string, unknown>;
  error?: string | null;
  queryType?: string;
  elapsed_ms?: number;
  parse_ms?: number;
  plan_ms?: number;
  execute_ms?: number;
  plan?: {
    root?: PlanNode;
  };
}

function extractOperators(node: PlanNode | undefined, out: Set<string>): void {
  if (!node) return;
  if (node.details && node.details.includes('WcojIntersect')) {
    out.add('WcojIntersect');
  }
  if (node.operator && node.operator !== 'ProduceResults') {
    out.add(node.operator);
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      extractOperators(child, out);
    }
  }
}

export function extractTelemetry(env: WireEnvelope): QueryTelemetry {
  const ops = new Set<string>();
  extractOperators(env.plan?.root, ops);
  const round2 = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  return {
    elapsedMs: round2(env.elapsed_ms),
    parseMs: round2(env.parse_ms),
    planMs: round2(env.plan_ms),
    executeMs: round2(env.execute_ms),
    operators: Array.from(ops).slice(0, 4),
  };
}

export interface GuardrailProof {
  schemaRejected: boolean;
  schemaMessage: string;
  deleteType: string;
  readType: string;
}

export type AddExtBrandResult =
  | { ok: true; brand: BrandSummary }
  | { ok: false; missingIngredients: string[] };

export class MedClashDb {
  private db: RelateDb;
  public readonly stats: GraphStats;
  public readonly vecUrl?: string;
  private planCache = new Map<string, string[]>();
  private deferredIndexStatements: string[];
  private vectorsLoaded = false;
  private brandsCache: BrandSummary[] | null = null;
  private ingredientsCache: IngredientBrandGroup[] | null = null;
  private ingredientNameMap: Map<string, string> | null = null;
  private liveBrandMeta = new Map<string, { unmatched: string[]; answerSource: 'fda' | 'ai'; liveLabelUrl: string }>();

  /**
   * Live proof that Relate's guardrails are real, not UI checks: the graph type rejects a Brand
   * without its required properties, and db.classify() labels a DETACH DELETE as a write
   * before anything runs. Nothing is changed (a node that slipped through would be removed).
   */
  proveGuardrails(): GuardrailProof {
    const probe = JSON.parse(this.db.execute("CREATE (:Brand {key: '__schema_probe'})", null)) as WireEnvelope;
    if (!probe.error) this.db.execute("MATCH (b:Brand {key: '__schema_probe'}) DETACH DELETE b", null);
    const del = JSON.parse(this.db.classify('MATCH (n) DETACH DELETE n', null)) as WireEnvelope & { queryType?: string };
    const read = JSON.parse(this.db.classify('MATCH (b:Brand) RETURN count(b)', null)) as WireEnvelope & { queryType?: string };
    return {
      schemaRejected: Boolean(probe.error),
      schemaMessage: probe.error ? String(probe.error) : 'accepted (graph type not enforced)',
      deleteType: String(del.queryType ?? del.error ?? '?'),
      readType: String(read.queryType ?? read.error ?? '?'),
    };
  }

  constructor(db: RelateDb, stats: GraphStats, deferredIndexStatements: string[] = [], vecUrl?: string) {
    this.db = db;
    this.stats = stats;
    this.deferredIndexStatements = deferredIndexStatements;
    this.vecUrl = vecUrl;
    this.vectorsLoaded = !vecUrl;
  }

  /** Loads lazily fetched brand vector statements once before index creation. */
  public applyVectorScript(vecCypher: string): void {
    if (this.vectorsLoaded) return;
    this.vectorsLoaded = true;
    const stmts = vecCypher
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('//'));
    for (const stmt of stmts) {
      const parsed = JSON.parse(this.db.execute(stmt, null)) as WireEnvelope;
      if (parsed.error) {
        throw new Error(`Relate vector load failed: ${parsed.error}`);
      }
    }
  }

  public needsVectorLoad(): boolean {
    return !this.vectorsLoaded && Boolean(this.vecUrl);
  }

  public ensureSearchIndexes(): void {
    if (this.deferredIndexStatements.length === 0) return;
    const stmts = this.deferredIndexStatements;
    this.deferredIndexStatements = [];
    for (const stmt of stmts) {
      const parsed = JSON.parse(this.db.execute(stmt, null)) as WireEnvelope;
      if (parsed.error) {
        throw new Error(`Relate index creation failed: ${parsed.error}`);
      }
    }
  }

  public getQuery(name: string): { cypher: string; source: string } {
    if (SHARED_QUERIES[name]) {
      return {
        cypher: SHARED_QUERIES[name],
        source: QUERY_SOURCES[name] || `queries/${name}.cypher`,
      };
    }
    return {
      cypher: FALLBACK_QUERIES[name] || '',
      source: `web/src/fallbackQueries.ts (${name})`,
    };
  }

  public run(cypher: string, params?: Record<string, unknown>): WireEnvelope {
    const paramsJson = params ? JSON.stringify(params) : null;
    const raw = this.db.execute(cypher, paramsJson);
    const parsed = JSON.parse(raw) as WireEnvelope;
    if (parsed.error) {
      throw new Error(`Relate Cypher error: ${parsed.error}`);
    }
    return parsed;
  }

  public runWithTelemetry(
    queryName: string,
    cypher: string,
    params?: Record<string, unknown>
  ): { env: WireEnvelope; telemetry: QueryTelemetry } {
    const env = this.run(cypher, params);
    const telemetry = extractTelemetry(env);
    if (telemetry.operators.length === 0) {
      const cached = this.planCache.get(queryName);
      if (cached) {
        telemetry.operators = cached;
      } else {
        try {
          const paramsJson = params ? JSON.stringify(params) : null;
          const classified = JSON.parse(this.db.classify(cypher, paramsJson)) as WireEnvelope;
          const clsTel = extractTelemetry(classified);
          this.planCache.set(queryName, clsTel.operators);
          telemetry.operators = clsTel.operators;
        } catch {
          this.planCache.set(queryName, []);
        }
      }
    }
    return { env, telemetry };
  }

  public getAllBrands(): BrandSummary[] {
    if (this.brandsCache) return this.brandsCache;
    const res = this.run(`
      MATCH (b:Brand)
      OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
      RETURN b.key AS key, b.name AS name, b.manufacturer AS manufacturer, b.form AS form, b.source AS source,
             collect({name: i.name, mg: c.mg}) AS ingredients
      ORDER BY b.name ASC
    `);
    this.brandsCache = tagCoverage(res.rows.map(parseBrandRow), this.knownIngredients()).map((b) =>
      this.enrichLiveBrand(b)
    );
    return this.brandsCache;
  }

  public getBrandsByKeys(keys: string[]): BrandSummary[] {
    const unique = Array.from(new Set(keys.filter(Boolean)));
    if (unique.length === 0) return [];
    if (this.brandsCache) {
      const set = new Set(unique);
      return this.brandsCache.filter((b) => set.has(b.key));
    }
    const res = this.run(
      `
      MATCH (b:Brand)
      WHERE b.key IN $keys
      OPTIONAL MATCH (b)-[c:CONTAINS]->(i:Ingredient)
      RETURN b.key AS key, b.name AS name, b.manufacturer AS manufacturer, b.form AS form, b.source AS source,
             collect({name: i.name, mg: c.mg}) AS ingredients
      ORDER BY b.name ASC
      `,
      { keys: unique }
    );
    return tagCoverage(res.rows.map(parseBrandRow), this.knownIngredients()).map((b) => this.enrichLiveBrand(b));
  }

  private enrichLiveBrand(brand: BrandSummary): BrandSummary {
    const meta = this.liveBrandMeta.get(brand.key);
    if (!meta) return brand;
    const have = new Set(brand.ingredients.map((i) => i.name.toLowerCase()));
    const extraIngs = meta.unmatched
      .filter((name) => !have.has(name.toLowerCase()))
      .map((name) => ({ name, mg: null }));
    const baseUnknown = brand.ingredients.length > 0 ? (brand.unknownIngredients ?? []) : [];
    const unknown = [...new Set([...baseUnknown, ...meta.unmatched])];
    return {
      ...brand,
      ingredients: [...brand.ingredients, ...extraIngs],
      unknownIngredients: unknown,
      answerSource: meta.answerSource,
      liveLabelUrl: meta.liveLabelUrl,
      liveUnmapped: meta.unmatched,
    };
  }

  private knownIngredients(): Set<string> {
    return new Set(this.run(KNOWN_INGREDIENTS_CYPHER).rows.map((r) => String(r.name ?? '')));
  }

  public getIngredientMap(): Map<string, string> {
    if (this.ingredientNameMap) return this.ingredientNameMap;
    const res = this.run('MATCH (i:Ingredient) RETURN i.key AS key, i.name AS name');
    this.ingredientNameMap = new Map(
      res.rows.filter((r) => r.key && r.name).map((r) => [String(r.key), String(r.name)])
    );
    return this.ingredientNameMap;
  }

  public hasBrandKey(key: string): boolean {
    if (!key) return false;
    return this.run('MATCH (b:Brand {key: $key}) RETURN b.key AS key LIMIT 1', { key }).rows.length > 0;
  }

  /** Maps a live openFDA label against existing graph Ingredient nodes without mutating the graph. */
  public previewLiveFdaLabel(typedName: string, label: LabelFound): LiveFdaBrandPlan {
    return mapLabelToGraph(typedName, label, this.getIngredientMap(), this.stats.country ?? 'us');
  }

  /** Creates a live openFDA Brand node and links every ingredient that exists in the local graph. */
  public addLiveFdaBrand(typedName: string, label: LabelFound): BrandSummary {
    const plan = this.previewLiveFdaLabel(typedName, label);
    if (this.hasBrandKey(plan.key)) {
      const existing = this.getBrandsByKeys([plan.key])[0];
      if (existing) return existing;
    }
    this.db.begin();
    try {
      this.createLiveBrandNodes(plan);
      this.db.commit();
    } catch (err) {
      try {
        this.db.rollback();
      } catch {
        // ignore rollback failure
      }
      throw err;
    }
    this.liveBrandMeta.set(plan.key, {
      unmatched: plan.unmatchedIngredients,
      answerSource: plan.answerSource,
      liveLabelUrl: plan.sourceUrl,
    });
    this.brandsCache = null;
    this.ingredientsCache = null;
    return this.getBrandsByKeys([plan.key])[0]!;
  }

  private linkBrandIngredients(brandKey: string, ingredients: readonly { key: string; mg: number | null }[]): void {
    for (const ing of ingredients) {
      if (typeof ing.mg === 'number' && Number.isFinite(ing.mg)) {
        this.run(
          'MATCH (b:Brand {key: $key}), (i:Ingredient {key: $ingKey}) CREATE (b)-[:CONTAINS {mg: $mg}]->(i)',
          { key: brandKey, ingKey: ing.key, mg: ing.mg }
        );
      } else {
        this.run(
          'MATCH (b:Brand {key: $key}), (i:Ingredient {key: $ingKey}) CREATE (b)-[:CONTAINS]->(i)',
          { key: brandKey, ingKey: ing.key }
        );
      }
    }
  }

  private createLiveBrandNodes(plan: LiveFdaBrandPlan): void {
    this.run(
      `CREATE (:Brand {
        key: $key, name: $name, country: $country,
        manufacturer: '', form: $form, popular: 0, source: $source
      })`,
      {
        key: plan.key,
        name: plan.name,
        country: plan.country,
        form: plan.form || 'Tablet',
        source: liveBrandSourceValue(plan.sourceUrl),
      }
    );
    this.linkBrandIngredients(plan.key, plan.matchedIngredients);
  }

  /** Creates an extended Brand and its CONTAINS edges atomically; refuses if any ingredient is missing. */
  public addExtBrand(record: ExtBrandRecord): AddExtBrandResult {
    if (this.hasBrandKey(record.key)) {
      const existing = this.getBrandsByKeys([record.key])[0];
      if (existing) return { ok: true, brand: existing };
    }
    const wanted = [...new Set(record.ingredients.map((i) => i.key).filter(Boolean))];
    if (wanted.length === 0) return { ok: false, missingIngredients: [] };
    const found = this.run('MATCH (i:Ingredient) WHERE i.key IN $keys RETURN i.key AS key', { keys: wanted });
    const present = new Set(found.rows.map((r) => String(r.key ?? '')));
    const missing = wanted.filter((k) => !present.has(k));
    if (missing.length > 0) return { ok: false, missingIngredients: missing };

    this.db.begin();
    try {
      this.createExtBrandNodes(record);
      this.db.commit();
    } catch (err) {
      try {
        this.db.rollback();
      } catch {
        // ignore rollback failure
      }
      throw err;
    }
    this.brandsCache = null;
    this.ingredientsCache = null;
    const created = this.getBrandsByKeys([record.key])[0];
    if (!created) return { ok: false, missingIngredients: [] };
    return { ok: true, brand: created };
  }

  private createExtBrandNodes(record: ExtBrandRecord): void {
    this.run(
      `CREATE (:Brand {
        key: $key, name: $name, country: $country,
        manufacturer: $manufacturer, form: $form, popular: 0, source: $source
      })`,
      {
        key: record.key,
        name: record.name,
        country: record.country,
        manufacturer: '',
        form: record.form || 'Tablet',
        source: extBrandSourceValue(record.country, record.sourceId),
      }
    );
    this.linkBrandIngredients(record.key, record.ingredients);
  }

  public searchBrands(query: string, limit = 8): {
    results: BrandSummary[];
    cypher: string;
    querySource: string;
    vectorPreview: number[];
  } {
    const trimmed = normaliseQuery(query);
    const hybrid = this.getQuery('find_brand_hybrid');
    const useHybrid = Boolean(hybrid.cypher);
    const { cypher, source } = useHybrid ? hybrid : this.getQuery('find_brand');

    if (!trimmed) {
      return {
        results: this.getAllBrands().slice(0, limit),
        cypher,
        querySource: source,
        vectorPreview: [],
      };
    }

    this.ensureSearchIndexes();

    const vec = trigramVector(trimmed);
    let rows: BrandSummary[] = [];
    if (useHybrid) {
      try {
        const res = this.run(cypher, { query: trimmed, vec, limit });
        rows = res.rows.map(parseBrandRow);
      } catch {
        const fb = this.getQuery('find_brand');
        const res = this.run(fb.cypher, { vec, limit });
        rows = res.rows.map(parseBrandRow);
      }
    } else {
      const res = this.run(cypher, { vec, limit });
      rows = res.rows.map(parseBrandRow);
    }

    return {
      results: rows.slice(0, limit),
      cypher,
      querySource: source,
      vectorPreview: vec.slice(0, 8),
    };
  }

  /** Search results that really resemble the typed name; empty when we do not have the medicine. */
  public findCloseBrands(query: string, limit = 8): BrandSummary[] {
    if (/^multi[\s-]?vit/i.test(query.trim())) return this.multivitamins(limit);
    const close = this.searchBrands(query, limit).results.filter((b) => isCloseName(query, b));
    return close.length > 0 ? close : closestByName(query, this.getAllBrands(), limit);
  }

  /** No pack is called "multivitamin", so a typed one lists the packs with four or more vitamins. */
  private multivitamins(limit: number): BrandSummary[] {
    const vitamins = (b: BrandSummary) => b.ingredients.filter((i) => /vitamin|folic/i.test(i.name)).length;
    return this.getAllBrands().filter((b) => vitamins(b) >= 4).slice(0, limit);
  }

  public listMeals(): MealItem[] {
    const res = this.run(
      `MATCH (m:Meal) OPTIONAL MATCH (m)-[:HAS]->(f:Food)
       RETURN m.key AS key, m.name AS en, m.name_hi AS hi, m.name_te AS te, m.search_words AS words, f.key AS food
       ORDER BY m.name, f.key`
    );
    const meals = new Map<string, MealItem>();
    for (const r of res.rows) {
      const key = String(r.key);
      const meal = meals.get(key) ?? {
        key,
        names: { en: String(r.en), hi: String(r.hi), te: String(r.te) },
        searchWords: String(r.words ?? ''),
        foodKeys: [],
      };
      if (r.food) meal.foodKeys.push(String(r.food));
      meals.set(key, meal);
    }
    return Array.from(meals.values());
  }

  public listFoods(): FoodItem[] {
    const res = this.run(`MATCH (f:Food) RETURN f.key AS key, f.name AS name ORDER BY f.name ASC`);
    return res.rows.map((r) => ({
      key: String(r.key ?? ''),
      name: String(r.name ?? ''),
    }));
  }

  public listIngredientsWithTopBrands(): IngredientBrandGroup[] {
    if (this.ingredientsCache) return this.ingredientsCache;
    const res = this.run(`
      MATCH (i:Ingredient)<-[c:CONTAINS]-(b:Brand)
      RETURN i.key AS ing_key, i.name AS ing_name,
             b.key AS key, b.name AS name, b.manufacturer AS manufacturer,
             b.form AS form, b.source AS source,
             coalesce(b.popular, 0) AS popular, c.mg AS mg
      ORDER BY popular DESC, b.name ASC
    `);
    const byIng = new Map<string, IngredientBrandGroup>();
    for (const r of res.rows) {
      const ingKey = String(r.ing_key ?? '');
      const ingName = String(r.ing_name ?? '');
      if (!ingKey || !ingName) continue;
      let group = byIng.get(ingKey);
      if (!group) {
        group = { key: ingKey, name: ingName, brands: [] };
        byIng.set(ingKey, group);
      }
      const brandKey = String(r.key ?? '');
      if (!brandKey || group.brands.some((b) => b.key === brandKey)) continue;
      group.brands.push({
        key: brandKey,
        name: String(r.name ?? ''),
        manufacturer: String(r.manufacturer ?? ''),
        form: String(r.form ?? 'Tablet'),
        source: String(r.source ?? ''),
        ingredients: [{ name: ingName, mg: typeof r.mg === 'number' ? r.mg : null }],
        popular: typeof r.popular === 'number' ? r.popular : 0,
      });
    }
    this.ingredientsCache = Array.from(byIng.values());
    return this.ingredientsCache;
  }

  public listPeople(): PersonItem[] {
    const peopleRes = this.run(`MATCH (p:Person) RETURN p.name AS name, p.age AS age ORDER BY p.age DESC`);
    const { cypher } = this.getQuery('household_cabinet');
    return peopleRes.rows.map((p) => {
      const name = String(p.name ?? '');
      const age = typeof p.age === 'number' ? p.age : null;
      const cabRes = this.run(cypher, { person: name });
      const brands = cabRes.rows
        .filter((r) => r.brand_key || r.key)
        .map((r) => ({
          key: String(r.brand_key ?? r.key ?? ''),
          name: String(r.brand_name ?? r.brand ?? r.name ?? ''),
          dose: r.dose ? String(r.dose) : undefined,
          dosesPerDay:
            typeof r.doses_per_day === 'number' && r.doses_per_day > 0 ? r.doses_per_day : null,
          since: r.since ? String(r.since) : undefined,
        }));
      return { name, age, brands };
    });
  }

  public checkCabinet(
    brandKeys: string[],
    foodKeys: string[],
    person?: string,
    dosesByKey?: DoseMap
  ): { clashes: ClashItem[]; swaps: SaferSwapItem[]; swapRefusal: SwapRefusal | null; triple: TripleRisk | null; brain: BrainLoad | null; nutrients: NutrientTotals; elapsedMs: number } {
    const t0 = performance.now();
    const uniqueBrands = Array.from(new Set(brandKeys.filter(Boolean)));
    const uniqueFoods = Array.from(new Set(foodKeys.filter(Boolean)));
    const personParam = person && person.trim().toLowerCase() !== 'custom' ? person.trim() : '';

    if (uniqueBrands.length === 0) {
      return { clashes: [], swaps: [], swapRefusal: null, triple: null, brain: null, nutrients: EMPTY_NUTRIENT_TOTALS, elapsedMs: 0 };
    }

    const clashes: ClashItem[] = [];
    const seenKeys = new Set<string>();

    // 1. Duplicate ingredient
    {
      const { cypher, source } = this.getQuery('duplicate_ingredient');
      const params = { brands: uniqueBrands, person: personParam };
      const { env: res, telemetry } = this.runWithTelemetry('duplicate_ingredient', cypher, params);
      for (const r of res.rows) {
        const b1 = String(r.brand1 ?? '');
        const b2 = String(r.brand2 ?? '');
        const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
        const b2k = String(r.brand2_key ?? normalizeBrandKey(b2));
        const ing = String(r.ingredient ?? '');
        const mg1 = typeof r.mg1 === 'number' ? r.mg1 : null;
        const mg2 = typeof r.mg2 === 'number' ? r.mg2 : null;
        const dpd1 = typeof r.doses_per_day1 === 'number' && r.doses_per_day1 > 0 ? r.doses_per_day1 : null;
        const dpd2 = typeof r.doses_per_day2 === 'number' && r.doses_per_day2 > 0 ? r.doses_per_day2 : null;
        const maxMg = typeof r.max_daily_mg === 'number' ? r.max_daily_mg : null;
        const totalMg = (mg1 ?? 0) + (mg2 ?? 0);
        const clashKey = `duplicate_ingredient:${[b1k, b2k].sort().join('+')}:${normalizeBrandKey(ing)}`;
        if (seenKeys.has(clashKey)) continue;
        seenKeys.add(clashKey);

        const dailyMg = typeof r.total_daily_mg === 'number' && r.total_daily_mg > 0 ? r.total_daily_mg : null;
        const exceeds = r.exceeds_max_daily === true || (dailyMg !== null && maxMg !== null && dailyMg > maxMg);
        const doseNote = formatDuplicateDoseNote({ ing, mg1, mg2, dpd1, dpd2, totalMg, dailyMg, maxMg, exceeds });

        clashes.push({
          id: clashKey,
          clashKey,
          type: 'duplicate_ingredient',
          severity: 'major',
          title: `Duplicate ${ing} in ${b1} & ${b2}`,
          summary: `Both ${b1} and ${b2} contain ${ing}, risking accidental double-dosing.`,
          detail: doseNote,
          brands: [b1, b2],
          brandKeys: [b1k, b2k],
          source: String(r.source ?? 'FDA OTC Label'),
          path: parsePath(r.path, [
            { label: 'Brand', name: b1 },
            { rel: 'CONTAINS', dir: 'out', meta: mg1 ? `${mg1} mg` : undefined },
            { label: 'Ingredient', name: ing },
            { rel: 'CONTAINS', dir: 'in', meta: mg2 ? `${mg2} mg` : undefined },
            { label: 'Brand', name: b2 },
          ]),
          cypher,
          querySource: source,
          params,
          telemetry,
        });
      }
    }

    // 2. Direct interaction
    {
      const { cypher, source } = this.getQuery('direct_interaction');
      const params = { brands: uniqueBrands };
      const { env: res, telemetry } = this.runWithTelemetry('direct_interaction', cypher, params);
      for (const r of res.rows) {
        const b1 = String(r.brand1 ?? '');
        const b2 = String(r.brand2 ?? '');
        const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
        const b2k = String(r.brand2_key ?? normalizeBrandKey(b2));
        const i1 = String(r.ingredient1 ?? '');
        const i2 = String(r.ingredient2 ?? '');
        const sev = String(r.severity ?? 'moderate').toLowerCase() === 'major' ? 'major' : 'moderate';
        const effect = String(r.effect ?? `${i1} interacts with ${i2}.`);
        const clashKey = `direct_interaction:${[b1k, b2k].sort().join('+')}:${[normalizeBrandKey(i1), normalizeBrandKey(i2)].sort().join('+')}`;
        if (seenKeys.has(clashKey)) continue;
        seenKeys.add(clashKey);

        clashes.push({
          id: clashKey,
          clashKey,
          type: 'direct_interaction',
          severity: sev,
          title: `${b1} × ${b2} direct interaction`,
          summary: `${i1} (in ${b1}) directly interacts with ${i2} (in ${b2}).`,
          detail: effect,
          brands: [b1, b2],
          brandKeys: [b1k, b2k],
          source: String(r.source ?? 'FDA Drug Label'),
          path: parsePath(r.path, [
            { label: 'Brand', name: b1 },
            { rel: 'CONTAINS', dir: 'out' },
            { label: 'Ingredient', name: i1 },
            { rel: 'INTERACTS_WITH', dir: 'out', meta: sev },
            { label: 'Ingredient', name: i2 },
            { rel: 'CONTAINS', dir: 'in' },
            { label: 'Brand', name: b2 },
          ]),
          cypher,
          querySource: source,
          params,
          telemetry,
        });
      }
    }

    // 3. Enzyme clash (drug-drug or drug-food)
    {
      const { cypher, source } = this.getQuery('enzyme_clash');
      const params = { brands: uniqueBrands, foods: uniqueFoods };
      const { env: res, telemetry } = this.runWithTelemetry('enzyme_clash', cypher, params);
      for (const r of res.rows) {
        const b1 = String(r.brand1 ?? '');
        const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
        const substrate = String(r.substrate ?? '');
        const enzyme = String(r.enzyme ?? '');
        const action = String(r.action ?? 'INHIBITS');
        const strength = String(r.strength ?? 'moderate');
        const modBrand = String(r.modifier_brand ?? r.modifier_name ?? '');
        const modKey = String(r.modifier_key ?? normalizeBrandKey(modBrand));
        const modType = String(r.modifier_type ?? 'Food');
        const clashKey = `enzyme_clash:${b1k}:${normalizeBrandKey(enzyme)}:${modKey}`;
        if (seenKeys.has(clashKey)) continue;
        seenKeys.add(clashKey);

        const verb = action === 'INDUCES' ? 'induces (speeds up)' : 'inhibits (blocks)';
        const actionNoun = action === 'INDUCES' ? 'induction' : 'inhibition';
        const sev = strength.toLowerCase() === 'strong' ? 'major' : 'moderate';

        clashes.push({
          id: clashKey,
          clashKey,
          type: 'enzyme_clash',
          severity: sev,
          title: `${enzyme} enzyme clash: ${b1} & ${modBrand}`,
          summary: `${modBrand} ${verb} ${enzyme}, which processes ${substrate} in ${b1}.`,
          detail: `${strength[0]!.toUpperCase() + strength.slice(1)} ${actionNoun} of ${enzyme} can alter ${substrate} levels in the body.`,
          brands: modType === 'Food' ? [b1] : [b1, modBrand],
          brandKeys: modType === 'Food' ? [b1k] : [b1k, modKey],
          source: String(r.source ?? 'FDA CYP Enzyme Table'),
          path: parsePath(r.path, [
            { label: 'Brand', name: b1 },
            { rel: 'CONTAINS', dir: 'out' },
            { label: 'Ingredient', name: substrate },
            { rel: 'METABOLIZED_BY', dir: 'out' },
            { label: 'Enzyme', name: enzyme },
            { rel: action, dir: 'in' },
            { label: modType, name: modBrand },
          ]),
          cypher,
          querySource: source,
          params,
          telemetry,
        });
      }
    }

    // 4. Same drug class
    {
      const { cypher, source } = this.getQuery('same_class');
      const params = { brands: uniqueBrands };
      const { env: res, telemetry } = this.runWithTelemetry('same_class', cypher, params);
      for (const r of res.rows) {
        const b1 = String(r.brand1 ?? '');
        const b2 = String(r.brand2 ?? '');
        const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
        const b2k = String(r.brand2_key ?? normalizeBrandKey(b2));
        const i1 = String(r.ingredient1 ?? '');
        const i2 = String(r.ingredient2 ?? '');
        const dc = String(r.drug_class ?? '');
        const sev = String(r.severity ?? 'moderate').toLowerCase() === 'major' ? 'major' : 'moderate';
        const clashKey = `same_class:${[b1k, b2k].sort().join('+')}:${normalizeBrandKey(dc)}`;
        if (seenKeys.has(clashKey)) continue;
        seenKeys.add(clashKey);

        clashes.push({
          id: clashKey,
          clashKey,
          type: 'same_class',
          severity: sev,
          title: `Two ${dc} medicines: ${b1} & ${b2}`,
          summary: `${b1} (${i1}) and ${b2} (${i2}) belong to the same drug class (${dc}).`,
          detail: `Stacking two ${dc} medicines increases overlapping side-effect risk without extra benefit.`,
          brands: [b1, b2],
          brandKeys: [b1k, b2k],
          source: String(r.source ?? 'FDA Drug Class Guidance'),
          path: parsePath(r.path, [
            { label: 'Brand', name: b1 },
            { rel: 'CONTAINS', dir: 'out' },
            { label: 'Ingredient', name: i1 },
            { rel: 'IN_CLASS', dir: 'out' },
            { label: 'DrugClass', name: dc },
            { rel: 'IN_CLASS', dir: 'in' },
            { label: 'Ingredient', name: i2 },
            { rel: 'CONTAINS', dir: 'in' },
            { label: 'Brand', name: b2 },
          ]),
          cypher,
          querySource: source,
          params,
          telemetry,
        });
      }
    }

    // 5. Blocked Escape Route (5th rule: every CYP clearance enzyme of a drug is inhibited)
    {
      const { cypher, source } = this.getQuery('blocked_escape');
      if (cypher) {
        const params = { brands: uniqueBrands, foods: uniqueFoods };
        try {
          const { env: res, telemetry } = this.runWithTelemetry('blocked_escape', cypher, params);
          for (const r of res.rows) {
            const b1 = String(r.brand1 ?? r.brand ?? '');
            const b1k = String(r.brand1_key ?? r.brand_key ?? normalizeBrandKey(b1));
            const sub = String(r.substrate ?? r.ingredient ?? '');
            const enzymes = Array.isArray(r.enzymes)
              ? r.enzymes.map(String)
              : r.enzyme
                ? [String(r.enzyme)]
                : [];
            const blockers = Array.isArray(r.blockers)
              ? r.blockers.map(String)
              : r.blocker
                ? [String(r.blocker)]
                : [];
            const clashKey = `blocked_escape:${b1k}:${normalizeBrandKey(sub)}`;
            if (!b1 || seenKeys.has(clashKey)) continue;
            seenKeys.add(clashKey);

            const enzLabel = enzymes.join(' + ') || 'CYP enzymes';
            const blkLabel = blockers.join(', ') || 'cabinet inhibitors';
            const direction: BlockedEscapeDirection =
              String(r.direction ?? '') === 'activation_blocked' ? 'activation_blocked' : 'clearance_blocked';
            const isActivation = direction === 'activation_blocked';
            clashes.push({
              id: clashKey,
              clashKey,
              type: 'blocked_escape',
              severity: 'major',
              direction,
              title: isActivation
                ? `Blocked activation: ${b1} (${sub})`
                : `Blocked escape route: ${b1} (${sub})`,
              summary: isActivation
                ? `Every documented enzyme activating ${sub} (${enzLabel}) is inhibited by ${blkLabel}.`
                : `Every documented clearance pathway for ${sub} (${enzLabel}) is inhibited by ${blkLabel}.`,
              detail: isActivation
                ? `${sub} may not be turned into its active form, so it may not work — every activating enzyme in our data is blocked by something in this cabinet.`
                : `When all metabolic escape routes are simultaneously blocked, drug accumulation risk rises sharply — a multi-drug graph pattern pairwise tables miss.`,
              brands: [b1],
              brandKeys: [b1k],
              source: String(r.source ?? 'FDA CYP Enzyme Table (fda.gov)'),
              path: parsePath(r.path, [
                { label: 'Brand', name: b1 },
                { rel: 'CONTAINS', dir: 'out' },
                { label: 'Ingredient', name: sub },
                { rel: 'METABOLIZED_BY', dir: 'out' },
                { label: 'Enzyme', name: enzLabel },
                { rel: 'INHIBITS', dir: 'in' },
                { label: 'Brand', name: blkLabel },
              ]),
              cypher,
              querySource: source,
              params,
              telemetry,
            });
          }
        } catch {
          // Optional 5th rule query — ignore if not yet present in older query set
        }
      }
    }

    // 6. Indian Diet / Food direct interactions (Food -[:INTERACTS_WITH]-> Ingredient)
    if (uniqueFoods.length > 0) {
      const { cypher, source } = this.getQuery('food_interaction');
      if (cypher) {
        const params = { brands: uniqueBrands, foods: uniqueFoods };
        try {
          const { env: res, telemetry } = this.runWithTelemetry('food_interaction', cypher, params);
          for (const r of res.rows) {
            const b1 = String(r.brand1 ?? '');
            const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
            const ing = String(r.ingredient1 ?? '');
            const foodName = String(r.food_name ?? '');
            const foodKey = String(r.food_key ?? normalizeBrandKey(foodName));
            const clashKey = `food_interaction:${b1k}:${foodKey}`;
            if (!b1 || !foodName || seenKeys.has(clashKey)) continue;
            seenKeys.add(clashKey);

            const sev = String(r.severity ?? 'moderate').toLowerCase() === 'major' ? 'major' : 'moderate';
            const effect = String(r.effect ?? r.explain ?? 'Documented food-drug interaction.');
            clashes.push({
              id: clashKey,
              clashKey,
              type: 'food_interaction',
              severity: sev,
              title: `${foodName} + ${b1} (${ing})`,
              summary: `${foodName} interacts with ${ing} in ${b1}.`,
              detail: effect,
              brands: [b1, foodName],
              brandKeys: [b1k],
              source: String(r.source ?? 'FDA Drug Label'),
              path: parsePath(r.path, [
                { label: 'Brand', name: b1 },
                { rel: 'CONTAINS', dir: 'out' },
                { label: 'Ingredient', name: ing },
                { rel: 'INTERACTS_WITH', dir: 'in' },
                { label: 'Food', name: foodName },
              ]),
              cypher,
              querySource: source,
              params,
              telemetry,
            });
          }
        } catch {
          // optional if fixture lacks query
        }
      }
    }

    // 7. Dose-spacing rules (SPACE_APART {hours, reason, source})
    {
      const { cypher, source } = this.getQuery('spacing');
      if (cypher) {
        const params = { brands: uniqueBrands, foods: uniqueFoods };
        try {
          const { env: res, telemetry } = this.runWithTelemetry('spacing', cypher, params);
          for (const r of res.rows) {
            const b1 = String(r.brand1 ?? '');
            const b1k = String(r.brand1_key ?? normalizeBrandKey(b1));
            const ing = String(r.ingredient1 ?? '');
            const otherName = String(r.other_name ?? '');
            const otherKey = String(r.other_key ?? normalizeBrandKey(otherName));
            const otherType = String(r.other_type ?? 'Brand');
            const hours = Number(r.hours ?? 0);
            const explain = String(r.explain ?? '');
            if (!b1 || !otherName || hours <= 0) continue;

            // Attach spacing advice directly onto any matching existing clash card
            let attached = false;
            for (const c of clashes) {
              const hasB1 = c.brandKeys.includes(b1k);
              const hasOther =
                otherType === 'Brand'
                  ? c.brandKeys.includes(otherKey)
                  : c.brands.some((x) => x.toLowerCase() === otherName.toLowerCase());
              if (hasB1 && hasOther) {
                if (!c.spacingHours || hours > c.spacingHours) {
                  c.spacingHours = hours;
                  c.spacingAdvice = explain;
                }
                attached = true;
              }
            }

            if (!attached) {
              const pairId =
                otherType === 'Brand'
                  ? [b1k, otherKey].sort().join(':')
                  : `${b1k}:${otherKey}`;
              const clashKey = `spacing:${pairId}`;
              if (seenKeys.has(clashKey)) continue;
              seenKeys.add(clashKey);

              clashes.push({
                id: clashKey,
                clashKey,
                type: 'spacing',
                severity: 'moderate',
                title: `Space ${b1} and ${otherName} ≥ ${hours} h apart`,
                summary: `Keep at least ${hours} hours between ${b1} (${ing}) and ${otherName}.`,
                detail: explain,
                brands: [b1, otherName],
                brandKeys: otherType === 'Brand' ? [b1k, otherKey] : [b1k],
                source: String(r.source ?? 'FDA Drug Label'),
                path: parsePath(r.path, [
                  { label: 'Brand', name: b1 },
                  { rel: 'CONTAINS', dir: 'out' },
                  { label: 'Ingredient', name: ing },
                  { rel: 'SPACE_APART', dir: 'out' },
                  { label: otherType, name: otherName },
                ]),
                cypher,
                querySource: source,
                params,
                telemetry,
                spacingHours: hours,
                spacingAdvice: explain,
              });
            }
          }
        } catch {
          // optional if fixture lacks query
        }
      }
    }

    // Sort: major first, then by type priority
    const typeOrder: Record<string, number> = {
      blocked_escape: 0,
      duplicate_ingredient: 1,
      direct_interaction: 2,
      food_interaction: 3,
      enzyme_clash: 4,
      same_class: 5,
      spacing: 6,
    };
    clashes.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'major' ? -1 : 1;
      return (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9);
    });

    // 5. Safer swaps (NOT EXISTS clash path to rest of cabinet)
    const swaps: SaferSwapItem[] = [];
    const flaggedBrandKeys = Array.from(new Set(clashes.flatMap((c) => c.brandKeys)));
    const { cypher: swapCypher, source: swapSource } = this.getQuery('safer_swap');
    const seenSwaps = new Set<string>();
    const swapRefusal = this.swapRefusal(uniqueBrands);

    for (const flaggedKey of swapRefusal ? [] : flaggedBrandKeys.slice(0, 4)) {
      const params = {
        flagged_brand: flaggedKey,
        brands: uniqueBrands,
        foods: uniqueFoods,
      };
      try {
        const res = this.run(swapCypher, params);
        for (const r of res.rows) {
          const swapKey = String(r.swap_brand_key ?? '');
          const dedup = `${flaggedKey}->${swapKey}`;
          if (!swapKey || seenSwaps.has(dedup)) continue;
          seenSwaps.add(dedup);
          swaps.push({
            forBrand: String(r.flagged_brand ?? flaggedKey),
            forBrandKey: flaggedKey,
            swapBrand: String(r.swap_brand ?? swapKey),
            swapBrandKey: swapKey,
            ingredient: String(r.ingredient ?? ''),
            drugClass: String(r.drug_class ?? ''),
            condition: String(r.condition ?? ''),
            reason: `Also used for ${String(r.condition ?? 'this condition')} (${String(r.ingredient ?? '')}, ${String(r.drug_class ?? '')}) with no clash path to the rest of this cabinet in our data.`,
            cypher: swapCypher,
            querySource: swapSource,
            params,
          });
        }
      } catch {
        // Ignore if optional swap query has no match
      }
    }

    // US readers know paracetamol as acetaminophen: localise display text only (keys, Cypher and params untouched).
    if ((this.stats as { country?: string }).country === 'us') {
      const us = (s: unknown) =>
        typeof s === 'string' ? s.replace(/\bParacetamol\b(?! \()/g, 'Acetaminophen (paracetamol)') : s;
      for (const c of clashes) {
        c.title = us(c.title) as string;
        c.summary = us(c.summary) as string;
        c.detail = us(c.detail) as string;
        if (Array.isArray(c.path)) for (const step of c.path as Array<{ name?: string }>) if (step.name) step.name = us(step.name) as string;
      }
      for (const s of swaps as unknown as Array<Record<string, unknown>>) {
        for (const k of ['ingredient', 'reason', 'title', 'summary']) if (k in s) s[k] = us(s[k]);
      }
    }

    return {
      clashes,
      swaps: swaps.slice(0, 6),
      swapRefusal,
      triple: this.tripleRisk(uniqueBrands),
      brain: this.brainLoad(uniqueBrands),
      nutrients: this.nutrientTotals(uniqueBrands, personParam, dosesByKey),
      elapsedMs: Math.round((performance.now() - t0) * 10) / 10,
    };
  }

  /** queries/nutrient_total.cypher: sum each shared supplement nutrient across all cabinet products against the adult upper limit. */
  public nutrientTotals(brandKeys: string[], person = '', dosesByKey?: DoseMap): NutrientTotals {
    const { cypher } = this.getQuery('nutrient_total');
    if (!cypher || brandKeys.length === 0) return EMPTY_NUTRIENT_TOTALS;
    return buildNutrientTotals(this.run(cypher, { brands: brandKeys, person }).rows, dosesByKey);
  }

  /** queries/high_risk_cabinet.cypher: a cabinet with a blood thinner, ACEi/ARB + diuretic, lithium, methotrexate or digoxin gets no swaps. */
  public swapRefusal(brandKeys: string[]): SwapRefusal | null {
    const { cypher } = this.getQuery('high_risk_cabinet');
    if (!cypher || brandKeys.length === 0) return null;
    return buildSwapRefusal(this.run(cypher, { brands: brandKeys }).rows[0]);
  }

  /** queries/triple_risk.cypher: painkiller + ACE inhibitor or ARB + diuretic, wherever they sit in the cabinet. */
  public tripleRisk(brandKeys: string[]): TripleRisk | null {
    const { cypher } = this.getQuery('triple_risk');
    if (!cypher || brandKeys.length === 0) return null;
    return buildTripleRisk(this.run(cypher, { brands: brandKeys }).rows);
  }

  /** queries/brain_load.cypher: three or more different medicines that act on the brain. */
  public brainLoad(brandKeys: string[]): BrainLoad | null {
    const { cypher } = this.getQuery('brain_load');
    if (!cypher || brandKeys.length === 0) return null;
    return buildBrainLoad(this.run(cypher, { brands: brandKeys }).rows);
  }

  public getNamedQueryPresets(): NamedQueryPreset[] {
    const defs: { id: string; label: string; description: string }[] = [
      {
        id: 'duplicate_ingredient',
        label: 'Duplicate Ingredient',
        description: '2-hop Brand → Ingredient ← Brand + daily mg sum',
      },
      {
        id: 'blocked_escape',
        label: 'Blocked Escape Route',
        description: 'Multi-enzyme all() clearance trap across cabinet',
      },
      {
        id: 'safer_swap',
        label: 'Verified Swap (NOT EXISTS)',
        description: 'Finds alternatives with zero clash paths in our data',
      },
      {
        id: 'enzyme_clash',
        label: 'CYP Enzyme Clash',
        description: 'Multi-label Ingredient|Food CYP inhibitor/inducer path',
      },
      {
        id: 'timetable',
        label: 'Daily Schedule (SPACE_APART)',
        description: 'Fetches TAKES + drug/food SPACE_APART constraints',
      },
      {
        id: 'find_brand_hybrid',
        label: 'Hybrid Vector + Fulltext',
        description: '64-dim cosine vector SEARCH + FULLTEXT brand lookup',
      },
    ];
    return defs
      .map((d) => {
        const q = this.getQuery(d.id);
        return {
          ...d,
          cypher: q.cypher,
          source: q.source,
        };
      })
      .filter((p) => Boolean(p.cypher));
  }

  public runReadOnlyPlayground(
    cypher: string,
    params: Record<string, unknown> = {},
    mode: PlaygroundMode = 'run'
  ): PlaygroundResult {
    const trimmed = cypher.trim();
    if (!trimmed) {
      return {
        mode,
        columns: [],
        rows: [],
        elapsedMs: 0,
        parseMs: 0,
        planMs: 0,
        executeMs: 0,
        operators: [],
        error: 'Enter a read-only Cypher query to execute.',
      };
    }

    if (/\bSEARCH\b/i.test(trimmed) || /\bFULLTEXT\b/i.test(trimmed)) {
      this.ensureSearchIndexes();
    }

    const strippedLeading = trimmed.replace(/^(?:EXPLAIN|PROFILE)\s+/i, '');
    const effectiveParams =
      /\$person\b/.test(strippedLeading) && !('person' in params)
        ? { ...params, person: '' }
        : params;
    const paramsJson = Object.keys(effectiveParams).length > 0 ? JSON.stringify(effectiveParams) : null;

    // Engine-native read-only guard: classify via Relate parser/planner (never executes)
    // and enforce Relate's { readOnly: true } access mode on execution.
    try {
      const classified = JSON.parse(
        this.db.classify(strippedLeading, paramsJson)
      ) as WireEnvelope;
      if (classified.error) {
        return {
          mode,
          columns: [],
          rows: [],
          elapsedMs: 0,
          parseMs: 0,
          planMs: 0,
          executeMs: 0,
          operators: [],
          error: `Relate Cypher error: ${classified.error}`,
        };
      }
      if (classified.queryType !== 'r') {
        return {
          mode,
          columns: [],
          rows: [],
          elapsedMs: 0,
          parseMs: 0,
          planMs: 0,
          executeMs: 0,
          operators: [],
          error: `Read-only playground: write/schema statements (queryType="${classified.queryType ?? 'unknown'}") are blocked by Relate.`,
        };
      }
    } catch (err) {
      return {
        mode,
        columns: [],
        rows: [],
        elapsedMs: 0,
        parseMs: 0,
        planMs: 0,
        executeMs: 0,
        operators: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }

    const execCypher =
      mode === 'explain'
        ? `EXPLAIN ${strippedLeading}`
        : mode === 'profile'
          ? `PROFILE ${strippedLeading}`
          : strippedLeading;

    const t0 = performance.now();
    try {
      const raw = this.db.execute(execCypher, paramsJson, { readOnly: true });
      const env = JSON.parse(raw) as WireEnvelope;
      if (env.error) {
        throw new Error(`Relate Cypher error: ${env.error}`);
      }
      const tel = extractTelemetry(env);
      const wallMs = Math.round((performance.now() - t0) * 100) / 100;
      return {
        mode,
        columns: env.columns ?? [],
        rows: (env.rows ?? []).slice(0, 50),
        elapsedMs: tel.elapsedMs || wallMs,
        parseMs: tel.parseMs,
        planMs: tel.planMs,
        executeMs: tel.executeMs,
        operators: tel.operators,
        planRoot: env.plan?.root,
      };
    } catch (err) {
      return {
        mode,
        columns: [],
        rows: [],
        elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
        parseMs: 0,
        planMs: 0,
        executeMs: 0,
        operators: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public buildDailyTimetable(personName: string, brandKeys: string[]): TimetableResult {
    const t0 = performance.now();
    const { cypher, source } = this.getQuery('timetable');
    const person = personName && personName !== 'Custom' ? personName.trim() : '';
    const uniqueBrands = Array.from(new Set(brandKeys.filter(Boolean)));
    if (!cypher || (!person && uniqueBrands.length === 0)) {
      return solveTimetableFromRows([], person || null, cypher, source, 0);
    }
    const params = { person, brands: person ? [] : uniqueBrands };
    const res = this.run(cypher, params);
    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
    return solveTimetableFromRows(
      res.rows as TimetableQueryRow[],
      person || null,
      cypher,
      source,
      elapsedMs
    );
  }

  public getCabinetSubgraph(brandKeys: string[], foodKeys: string[], mealKeys: string[] = []): SubgraphData {
    const nodeMap = new Map<string, SubgraphData['nodes'][number]>();
    const edgeMap = new Map<string, SubgraphData['edges'][number]>();

    const addNode = (label: string, name: string, props: Record<string, unknown> = {}) => {
      const id = `${label}:${name}`;
      if (!nodeMap.has(id)) {
        nodeMap.set(id, { id, label, name, props });
      }
      return id;
    };

    const addEdge = (source: string, target: string, rel: string, props: Record<string, unknown> = {}) => {
      const id = `${source}-[${rel}]->${target}`;
      if (!edgeMap.has(id)) {
        edgeMap.set(id, { id, source, target, rel, props });
      }
    };

    if (brandKeys.length > 0) {
      const brandIng = this.run(
        `MATCH (b:Brand)-[c:CONTAINS]->(i:Ingredient)
         WHERE b.key IN $brands
         RETURN b.name AS bname, b.key AS bkey, b.manufacturer AS mfg, c.mg AS mg, i.name AS iname, i.max_daily_mg AS max_mg`,
        { brands: brandKeys }
      );
      for (const r of brandIng.rows) {
        const bId = addNode('Brand', String(r.bname), { key: r.bkey, manufacturer: r.mfg });
        const iId = addNode('Ingredient', String(r.iname), { max_daily_mg: r.max_mg });
        addEdge(bId, iId, 'CONTAINS', { mg: r.mg });
      }

      const ingClass = this.run(
        `MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[:IN_CLASS]->(dc:DrugClass)
         WHERE b.key IN $brands
         RETURN DISTINCT i.name AS iname, dc.name AS dcname`,
        { brands: brandKeys }
      );
      for (const r of ingClass.rows) {
        const iId = addNode('Ingredient', String(r.iname));
        const cId = addNode('DrugClass', String(r.dcname));
        addEdge(iId, cId, 'IN_CLASS');
      }

      const ingEnz = this.run(
        `MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[m:METABOLIZED_BY|INHIBITS|INDUCES]->(e:Enzyme)
         WHERE b.key IN $brands
         RETURN DISTINCT i.name AS iname, type(m) AS rel, e.name AS ename`,
        { brands: brandKeys }
      );
      for (const r of ingEnz.rows) {
        const iId = addNode('Ingredient', String(r.iname));
        const eId = addNode('Enzyme', String(r.ename));
        addEdge(iId, eId, String(r.rel));
      }

      const direct = this.run(
        `MATCH (b1:Brand)-[:CONTAINS]->(i1:Ingredient)-[r:INTERACTS_WITH|SPACE_APART]->(i2:Ingredient)<-[:CONTAINS]-(b2:Brand)
         WHERE b1.key IN $brands AND b2.key IN $brands AND b1.key <> b2.key
         RETURN DISTINCT i1.name AS i1, i2.name AS i2, type(r) AS rel, r.severity AS severity, r.effect AS effect`,
        { brands: brandKeys }
      );
      for (const r of direct.rows) {
        const i1 = addNode('Ingredient', String(r.i1));
        const i2 = addNode('Ingredient', String(r.i2));
        addEdge(i1, i2, String(r.rel), { severity: r.severity, effect: r.effect });
      }
    }

    if (foodKeys.length > 0) {
      const foodEnz = this.run(
        `MATCH (f:Food)-[r:INHIBITS|INDUCES]->(e:Enzyme)
         WHERE f.key IN $foods
         RETURN DISTINCT f.name AS fname, type(r) AS rel, r.strength AS strength, e.name AS ename`,
        { foods: foodKeys }
      );
      for (const r of foodEnz.rows) {
        const fId = addNode('Food', String(r.fname));
        const eId = addNode('Enzyme', String(r.ename));
        addEdge(fId, eId, String(r.rel), { strength: r.strength });
      }

      const foodIng = this.run(
        `MATCH (b:Brand)-[:CONTAINS]->(i:Ingredient)-[r:INTERACTS_WITH|SPACE_APART]-(f:Food)
         WHERE b.key IN $brands AND f.key IN $foods
         RETURN DISTINCT f.name AS fname, type(r) AS rel, i.name AS iname`,
        { brands: brandKeys, foods: foodKeys }
      );
      for (const r of foodIng.rows) {
        addEdge(addNode('Food', String(r.fname)), addNode('Ingredient', String(r.iname)), String(r.rel));
      }

      const mealFoods = this.run(
        `MATCH (m:Meal)-[:HAS]->(f:Food) WHERE m.key IN $meals RETURN m.key AS mkey, m.name AS mname, f.name AS fname`,
        { meals: mealKeys }
      );
      for (const r of mealFoods.rows) {
        const food = `Food:${String(r.fname)}`;
        if (nodeMap.has(food)) addEdge(addNode('Meal', String(r.mname), { key: r.mkey }), food, 'HAS');
      }
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
    };
  }

  public expandNodeNeighbours(label: string, name: string): SubgraphData {
    const allowedLabels = new Set(['Brand', 'Ingredient', 'Enzyme', 'Food', 'Meal', 'DrugClass', 'Condition', 'Person']);
    if (!allowedLabels.has(label)) return { nodes: [], edges: [] };

    const res = this.run(
      `MATCH (n:${label} {name: $name})-[r]-(m)
       RETURN
         labels(n)[0] AS nlabel, n.name AS nname,
         type(r) AS rel,
         labels(m)[0] AS mlabel, m.name AS mname,
         startNode(r) = n AS outgoing
       LIMIT 24`,
      { name }
    );

    const nodeMap = new Map<string, SubgraphData['nodes'][number]>();
    const edgeMap = new Map<string, SubgraphData['edges'][number]>();

    for (const r of res.rows) {
      const nLabel = String(r.nlabel ?? label);
      const nName = String(r.nname ?? name);
      const mLabel = String(r.mlabel ?? 'Node');
      const mName = String(r.mname ?? '');
      if (!mName) continue;

      const nId = `${nLabel}:${nName}`;
      const mId = `${mLabel}:${mName}`;
      nodeMap.set(nId, { id: nId, label: nLabel, name: nName, props: {} });
      nodeMap.set(mId, { id: mId, label: mLabel, name: mName, props: {} });

      const outgoing = Boolean(r.outgoing);
      const src = outgoing ? nId : mId;
      const dst = outgoing ? mId : nId;
      const rel = String(r.rel ?? 'RELATED');
      const eId = `${src}-[${rel}]->${dst}`;
      edgeMap.set(eId, { id: eId, source: src, target: dst, rel, props: {} });
    }

    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
    };
  }
  public recordPersonTakes(
    personName: string,
    brandKey: string,
    dose = 'as directed',
    since = '2026-12'
  ): { person: string; brand: string; brandKey: string } {
    this.db.begin();
    try {
      const res = this.run(
        `MATCH (b:Brand {key: $brandKey})
         MERGE (p:Person {name: $person})
         MERGE (p)-[t:TAKES]->(b)
         SET t.dose = $dose, t.since = $since
         RETURN p.name AS person, b.name AS brand, b.key AS brand_key`,
        { person: personName, brandKey, dose, since }
      );
      this.db.commit();
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Brand key '${brandKey}' not found.`);
      }
      return {
        person: String(row.person ?? personName),
        brand: String(row.brand ?? brandKey),
        brandKey: String(row.brand_key ?? brandKey),
      };
    } catch (err) {
      try {
        this.db.rollback();
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  public exportHouseholdCypher(): string {
    const people = this.listPeople();
    const lines: string[] = [
      '// MedClash Household Memory Export (Relate Cypher 25)',
      `// Exported: ${new Date().toISOString()}`,
      '',
    ];
    for (const p of people) {
      const agePart = p.age !== null ? `, age: ${p.age}` : '';
      lines.push(`MERGE (:Person {name: ${JSON.stringify(p.name)}${agePart}});`);
      for (const b of p.brands) {
        const dose = b.dose ?? 'as directed';
        const since = b.since ?? '2026-12';
        lines.push(
          `MATCH (p:Person {name: ${JSON.stringify(p.name)}}), (b:Brand {key: ${JSON.stringify(b.key)}}) ` +
            `MERGE (p)-[t:TAKES]->(b) SET t.dose = ${JSON.stringify(dose)}, t.since = ${JSON.stringify(since)};`
        );
      }
      lines.push('');
    }
    return lines.join('\n');
  }
}

interface DuplicateDoseArgs {
  ing: string;
  mg1: number | null;
  mg2: number | null;
  dpd1: number | null;
  dpd2: number | null;
  totalMg: number;
  dailyMg: number | null;
  maxMg: number | null;
  exceeds: boolean;
}

function formatDuplicateDoseNote(a: DuplicateDoseArgs): string {
  const maxText = a.maxMg ? `${a.maxMg.toLocaleString('en-US')} mg/day` : '';
  const dailyMath =
    a.mg1 && a.dpd1 && a.mg2 && a.dpd2
      ? ` (${a.mg1} mg × ${a.dpd1} + ${a.mg2} mg × ${a.dpd2})`
      : '';
  if (a.dailyMg !== null && a.maxMg) {
    return `${a.dailyMg.toLocaleString('en-US')} mg/day of ${a.ing} at the current doses — ${a.exceeds ? 'OVER' : 'within'} the adult max of ${maxText}${dailyMath}.`;
  }
  if (a.dailyMg !== null) {
    return `${a.dailyMg.toLocaleString('en-US')} mg/day of ${a.ing} at the current doses${dailyMath}.`;
  }
  if (a.mg1 && a.mg2) {
    return `Daily total is unknown because no dose was entered (${a.mg1} mg + ${a.mg2} mg = ${a.totalMg} mg per combined dose${maxText ? `; adult limit: ${maxText}` : ''}).`;
  }
  return `Daily total is unknown because no dose was entered${maxText ? ` (adult limit: ${maxText})` : ''}.`;
}

function parseBrandRow(r: Record<string, unknown>): BrandSummary {
  const rawIngs = Array.isArray(r.ingredients) ? r.ingredients : [];
  const ingredients = rawIngs
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && (x as Record<string, unknown>).name))
    .map((x) => ({
      name: String(x.name),
      mg: typeof x.mg === 'number' ? x.mg : null,
    }));

  const source = String(r.source ?? '');
  const extSource = extSourceFromBrandSource(source);
  const sourceId = extSourceIdFromBrandSource(source);

  return {
    key: String(r.key ?? ''),
    name: String(r.name ?? ''),
    manufacturer: String(r.manufacturer ?? ''),
    form: String(r.form ?? 'Tablet'),
    source,
    ingredients,
    score: typeof r.score === 'number' ? r.score : undefined,
    popular: typeof r.popular === 'number' ? r.popular : undefined,
    ...(extSource ? { extSource } : {}),
    ...(sourceId ? { sourceId } : {}),
  };
}

function parsePath(raw: unknown, fallback: PathStep[]): PathStep[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const steps: PathStep[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.rel === 'string') {
      const dir = obj.dir === 'in' ? 'in' : obj.dir === 'out' ? 'out' : undefined;
      steps.push({ rel: obj.rel, dir, meta: obj.meta ? String(obj.meta) : undefined });
    } else if (typeof obj.label === 'string' && typeof obj.name === 'string') {
      steps.push({ label: obj.label, name: obj.name, meta: obj.meta ? String(obj.meta) : undefined });
    }
  }
  return steps.length > 0 ? steps : fallback;
}

function buildStats(db: RelateDb, loadMs: number, cypherSource: string, hasRealData: boolean): GraphStats {
  const count = (q: string) => {
    const parsed = JSON.parse(db.execute(q, null)) as WireEnvelope;
    if (parsed.error || !parsed.rows[0]) return 0;
    const val = Object.values(parsed.rows[0])[0];
    return typeof val === 'number' ? val : 0;
  };
  return {
    nodes: count('MATCH (n) RETURN count(n) AS c'),
    relationships: count('MATCH ()-[r]->() RETURN count(r) AS c'),
    brands: count('MATCH (b:Brand) RETURN count(b) AS c'),
    ingredients: count('MATCH (i:Ingredient) RETURN count(i) AS c'),
    enzymes: count('MATCH (e:Enzyme) RETURN count(e) AS c'),
    loadMs: Math.round(loadMs),
    cypherSource,
    hasRealData,
  };
}

function buildStatsFromExport(
  loadMs: number,
  cypherSource: string,
  hasRealData: boolean,
  exportStats: Record<string, unknown> | null = EXPORT_STATS,
  country: CountryCode = 'in'
): GraphStats | null {
  if (!exportStats || typeof exportStats !== 'object') return null;
  const s = exportStats;
  const labels = (s.labels && typeof s.labels === 'object' ? s.labels : {}) as Record<string, unknown>;
  const nodes = typeof s.nodes === 'number' ? s.nodes : 0;
  const relationships = typeof s.relationships === 'number' ? s.relationships : 0;
  if (nodes <= 0 || relationships <= 0) return null;
  return {
    nodes,
    relationships,
    brands: typeof labels.Brand === 'number' ? labels.Brand : 0,
    ingredients: typeof labels.Ingredient === 'number' ? labels.Ingredient : 0,
    enzymes: typeof labels.Enzyme === 'number' ? labels.Enzyme : 0,
    loadMs: Math.round(loadMs),
    cypherSource,
    hasRealData,
    country,
  };
}

function loadScriptIntoDb(db: RelateDb, cypherScript: string): void {
  const envelopes = db.executeScript(cypherScript, null);
  for (let i = 0; i < envelopes.length; i++) {
    const parsed = JSON.parse(envelopes[i]) as WireEnvelope;
    if (parsed.error) {
      throw new Error(`Graph load failed at statement #${i + 1}: ${parsed.error}`);
    }
  }
}

async function loadScriptIntoDbAsync(db: RelateDb, cypherScript: string): Promise<string[]> {
  const lines = cypherScript
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));

  const statements: string[] = [];
  const deferredIndexes: string[] = [];
  let buf = '';
  for (const line of lines) {
    buf = buf ? `${buf}\n${line}` : line;
    if (line.endsWith(';')) {
      if (/^CREATE\s+(VECTOR|FULLTEXT)\s+INDEX\b/i.test(buf)) {
        deferredIndexes.push(buf);
      } else {
        statements.push(buf);
      }
      buf = '';
    }
  }
  if (buf) statements.push(buf);

  const { seed, vectors } = splitBrandVectors(statements);
  const batched = batchSeedStatements(seed);
  for (let i = 0; i < batched.length; i++) {
    const raw = db.execute(batched[i]!, null);
    const parsed = JSON.parse(raw) as WireEnvelope;
    if (parsed.error) {
      throw new Error(`Graph load failed at statement #${i + 1}: ${parsed.error}`);
    }
  }
  return [...vectors, ...deferredIndexes];
}

const cachedByCountry = new Map<CountryCode, Promise<MedClashDb>>();
let wasmInitPromise: Promise<unknown> | null = null;

export { detectDefaultCountry } from './country';

/**
 * Boot Relate WASM in the browser for the selected country pack (`in` | `us`).
 * Fetches the seed Cypher in parallel with Relate WASM and caches each country's instance.
 */
export function bootBrowserDb(
  country: CountryCode = 'in',
  onProgress?: (stage: 'wasm' | 'data') => void,
  preloaded?: { wasmModule?: WebAssembly.Module; seedCypher?: string }
): Promise<MedClashDb> {
  const existing = cachedByCountry.get(country);
  if (existing) return existing;

  const promise = (async () => {
    const t0 = performance.now();
    onProgress?.('wasm');
    const pack = COUNTRY_PACKS?.[country];
    const seedUrl = pack?.seedUrl;
    const seedPromise = preloaded?.seedCypher
      ? Promise.resolve(preloaded.seedCypher)
      : pack?.cypher
        ? Promise.resolve(pack.cypher)
        : seedUrl
          ? fetch(seedUrl).then((res) => {
              if (!res.ok) throw new Error(`Failed to fetch medicine pack (${res.status})`);
              return res.text();
            })
          : Promise.resolve(GRAPH_CYPHER);

    if (!wasmInitPromise) {
      wasmInitPromise = preloaded?.wasmModule
        ? init({ module_or_path: preloaded.wasmModule })
        : import('@relate/relate-wasm/relate_bg.wasm?url').then(({ default: wasmUrl }) =>
            init({ module_or_path: wasmUrl })
          );
    }
    const [, cypherText] = await Promise.all([wasmInitPromise, seedPromise]);
    onProgress?.('data');

    const cypherSource = pack?.source ?? CYPHER_SOURCE;
    const exportStats = pack?.stats ?? EXPORT_STATS;
    const hasReal = pack?.hasRealData ?? HAS_REAL_DATA;

    const db = new RelateDb(false, null, RELATE_WASM_OPTIONS);
    const deferredIndexes = await loadScriptIntoDbAsync(db, cypherText);
    const loadMs = performance.now() - t0;
    const baseStats =
      buildStatsFromExport(loadMs, cypherSource, hasReal, exportStats, country) ??
      { ...buildStats(db, loadMs, cypherSource, hasReal), country };
    const stats = { ...baseStats, storageMode: 'memory' as const, country };
    return new MedClashDb(db, stats, deferredIndexes, pack?.cypher ? undefined : pack?.vecUrl);
  })();

  cachedByCountry.set(country, promise);
  return promise;
}

/**
 * Boot Relate WASM synchronously in Node / Vitest using raw wasm bytes.
 */
export function bootNodeDb(
  wasmBytes: BufferSource,
  customCypher?: string,
  country: CountryCode = 'in'
): MedClashDb {
  const t0 = performance.now();
  initSync({ module: wasmBytes });
  const pack = COUNTRY_PACKS?.[country];
  const cypherText = customCypher ?? pack?.cypher ?? GRAPH_CYPHER;
  const cypherSource = customCypher ? 'custom' : pack?.source ?? CYPHER_SOURCE;
  const hasReal = pack?.hasRealData ?? HAS_REAL_DATA;
  const db = new RelateDb(false, null, RELATE_WASM_OPTIONS);
  loadScriptIntoDb(db, cypherText);
  const loadMs = performance.now() - t0;
  const stats = {
    ...buildStats(db, loadMs, cypherSource, hasReal),
    storageMode: 'memory' as const,
    country,
  };
  return new MedClashDb(db, stats);
}
