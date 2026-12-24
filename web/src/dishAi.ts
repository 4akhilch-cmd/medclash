// Asks AI what a dish that is not in our list normally has. Runs only when the person presses the button.
import { parseDishReading, type DishReading, type DishRequest } from '../api/_lib/dish';
import { parseErrorCode, type OpinionErrorCode } from '../api/_lib/schema';
import type { MealItem } from './types';

export const DISH_URL = '/api/read-dish';
const CLIENT_TIMEOUT_MS = 38_000;

export type DishOutcome = { ok: true; reading: DishReading } | { ok: false; code: OpinionErrorCode };

/** Never throws. */
export async function readDish(request: DishRequest, fetcher: typeof fetch = fetch): Promise<DishOutcome> {
  try {
    const res = await fetcher(DISH_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
    const json = (await res.json()) as { model?: unknown };
    if (!res.ok) return { ok: false, code: parseErrorCode(json) ?? 'busy' };
    const reading = typeof json.model === 'string' ? parseDishReading(json, json.model) : null;
    return reading ? { ok: true, reading } : { ok: false, code: 'busy' };
  } catch {
    return { ok: false, code: 'busy' };
  }
}

/** A meal that lives only in this cabinet. Its name always says that AI read it. */
export function mealFromAi(dish: string, reading: DishReading): MealItem {
  const name = `${dish.charAt(0).toUpperCase()}${dish.slice(1)} (AI)`;
  return {
    key: `ai:${dish.toLowerCase()}`,
    names: { en: name, hi: name, te: name },
    searchWords: '',
    foodKeys: [...reading.foods],
  };
}
