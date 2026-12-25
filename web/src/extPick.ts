// Materializes any extended-index (`x...`) brands in the worker graph before adding them to the cabinet.
import { isExtKeyFormat, type FailedExtBrand } from './brandsExt';
import type { BrandSummary } from './types';
import type { MedClashWorkerClient } from './workerClient';

export interface MaterializedPickResult {
  added: BrandSummary[];
  failed: FailedExtBrand[];
}

export async function materializePickedBrands(
  db: MedClashWorkerClient,
  brands: readonly BrandSummary[]
): Promise<MaterializedPickResult> {
  const extKeys = [...new Set(brands.filter((b) => Boolean(b.extSource) || isExtKeyFormat(b.key)).map((b) => b.key))];
  if (extKeys.length === 0) return { added: [...brands], failed: [] };

  const res = await db.ensureExtBrands(extKeys);
  const failedKeys = new Set(res.failed.map((f) => f.key));
  const materialized = new Map(res.brands.map((b) => [b.key, b]));
  const added: BrandSummary[] = [];

  for (const b of brands) {
    if (failedKeys.has(b.key)) continue;
    added.push(materialized.get(b.key) ?? b);
  }
  return { added, failed: res.failed };
}
