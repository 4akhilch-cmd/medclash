export type ClashType =
  | 'duplicate_ingredient'
  | 'same_class'
  | 'enzyme_clash'
  | 'direct_interaction'
  | 'blocked_escape'
  | 'food_interaction'
  | 'spacing';

export type Severity = 'major' | 'moderate';

export type BlockedEscapeDirection = 'activation_blocked' | 'clearance_blocked';

export interface PathNodeStep {
  label: string;
  name: string;
  meta?: string;
}

export interface PathEdgeStep {
  rel: string;
  dir?: 'in' | 'out';
  meta?: string;
}

export type PathStep = PathNodeStep | PathEdgeStep;

export interface QueryTelemetry {
  elapsedMs: number;
  parseMs: number;
  planMs: number;
  executeMs: number;
  operators: string[];
}

export interface ClashItem {
  id: string;
  type: ClashType;
  severity: Severity;
  title: string;
  summary: string;
  detail: string;
  brands: string[];
  brandKeys: string[];
  source: string;
  path: PathStep[];
  cypher: string;
  querySource: string;
  params: Record<string, unknown>;
  /** Key used for parity comparison with Python tests */
  clashKey: string;
  /** Real Relate v1.6.0 wire envelope timings & plan operators */
  telemetry?: QueryTelemetry;
  /** Optional dose-spacing requirement in hours (from SPACE_APART graph edge) */
  spacingHours?: number;
  /** Optional plain-English dose-spacing advice */
  spacingAdvice?: string;
  /** The chosen meals that bring in the food of this clash (Meal -[:HAS]-> Food). */
  meals?: MealItem[];
  /** For blocked_escape: whether blocked enzymes stop prodrug activation or drug clearance. */
  direction?: BlockedEscapeDirection;
}

export type TimetableSlotKey =
  | 'empty_stomach'
  | 'breakfast'
  | 'lunch'
  | 'evening'
  | 'bedtime';

export interface TimetableRuleAttribution {
  rule: string;
  path: string;
  source: string;
}

export interface TimetablePlacement {
  brandKey: string;
  brandName: string;
  dose: string;
  ingredients: string[];
  rules: TimetableRuleAttribution[];
  /** Doses a day entered for this person; null when nobody entered one. */
  dosesPerDay?: number | null;
  /** Units swallowed at one time (2 for "2 caplets 3x daily"). */
  unitsPerTime?: number;
  /** Strength per dose and adult daily limit of each ingredient, from the graph. */
  ingredientDoses?: IngredientDose[];
  /** True for the second and later doses of the same medicine on the day. */
  repeat?: boolean;
}

export interface UnplacedDose {
  brandName: string;
  count: number;
  /** Set when the time is known (during the night) but has no slot; the amounts still count for the day. */
  overnight?: { units: number; ingredientDoses: IngredientDose[] };
}

export interface IngredientDose {
  key: string;
  name: string;
  mg: number | null;
  maxDailyMg: number | null;
}

export interface TimetableConflict {
  brand: string;
  other: string;
  hours: number;
  reason: string;
  source: string;
  path: string;
}

export interface TimetableResult {
  person: string | null;
  feasible: boolean;
  empty: boolean;
  slots: Record<TimetableSlotKey, TimetablePlacement[]>;
  conflicts: TimetableConflict[];
  /** Doses a day that do not fit the five daily slots at least 4 hours apart. */
  unplacedDoses?: UnplacedDose[];
  message?: string;
  cypher: string;
  querySource: string;
  elapsedMs: number;
}

export type PlaygroundMode = 'run' | 'explain' | 'profile';

export interface PlaygroundPlanNode {
  operator?: string;
  details?: string;
  children?: PlaygroundPlanNode[];
}

export interface PlaygroundResult {
  mode: PlaygroundMode;
  columns: string[];
  rows: Record<string, unknown>[];
  elapsedMs: number;
  parseMs: number;
  planMs: number;
  executeMs: number;
  operators: string[];
  planRoot?: PlaygroundPlanNode;
  error?: string;
}

export interface NamedQueryPreset {
  id: string;
  label: string;
  description: string;
  cypher: string;
  source: string;
}

export interface SaferSwapItem {
  forBrand: string;
  forBrandKey: string;
  swapBrand: string;
  swapBrandKey: string;
  ingredient: string;
  drugClass: string;
  condition: string;
  reason: string;
  cypher: string;
  querySource: string;
  params: Record<string, unknown>;
}

export type AnswerSource = 'graph' | 'fda' | 'ai';

export interface BrandSummary {
  key: string;
  name: string;
  manufacturer: string;
  form: string;
  source: string;
  ingredients: { name: string; mg: number | null }[];
  score?: number;
  popular?: number;
  /** Ingredients the graph holds no interaction data for; absent means not looked up (treat as a gap). */
  unknownIngredients?: string[];
  /** Country list when this row came from the wider brand index (`x...` keys). */
  extSource?: CountryCode;
  /** Optional source record id (e.g. FDA NDC for US extended brands). */
  sourceId?: string;
  /** Where this shelf medicine's answer comes from: local graph, live FDA label, or AI fallback. */
  answerSource?: AnswerSource;
  /** DailyMed/openFDA label link when added via live openFDA lookup. */
  liveLabelUrl?: string;
  /** Active ingredients from a live openFDA label that are not in the local 237-ingredient graph. */
  liveUnmapped?: string[];
}

export interface IngredientBrandGroup {
  key: string;
  name: string;
  brands: BrandSummary[];
}

export interface FoodItem {
  key: string;
  name: string;
}

/** A dish or drink people name ("palak paneer") and the foods that define it. */
export interface MealItem {
  key: string;
  names: { en: string; hi: string; te: string };
  searchWords: string;
  foodKeys: string[];
}

export interface PersonItem {
  name: string;
  age: number | null;
  brands: { key: string; name: string; dose?: string; dosesPerDay?: number | null; since?: string }[];
}

export type CountryCode = 'in' | 'us';

export interface GraphStats {
  nodes: number;
  relationships: number;
  brands: number;
  ingredients: number;
  enzymes: number;
  loadMs: number;
  cypherSource: string;
  hasRealData: boolean;
  storageMode?: 'opfs' | 'memory';
  country?: CountryCode;
}

export interface SubgraphData {
  nodes: { id: string; label: string; name: string; props: Record<string, unknown> }[];
  edges: { id: string; source: string; target: string; rel: string; props: Record<string, unknown> }[];
}
