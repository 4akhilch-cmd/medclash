export type ClashType =
  | 'duplicate_ingredient'
  | 'same_class'
  | 'enzyme_clash'
  | 'direct_interaction'
  | 'blocked_escape';

export type Severity = 'major' | 'moderate';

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

export interface BrandSummary {
  key: string;
  name: string;
  manufacturer: string;
  form: string;
  source: string;
  ingredients: { name: string; mg: number | null }[];
  score?: number;
  popular?: number;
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

export interface PersonItem {
  name: string;
  age: number | null;
  brands: { key: string; name: string; dose?: string; since?: string }[];
}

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
}

export interface SubgraphData {
  nodes: {
    id: string;
    label: string;
    name: string;
    props: Record<string, unknown>;
  }[];
  edges: {
    id: string;
    source: string;
    target: string;
    rel: string;
    props: Record<string, unknown>;
  }[];
}
