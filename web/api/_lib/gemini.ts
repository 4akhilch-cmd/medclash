// Calls Gemini over REST, moving down a model chain when one is overloaded, slow or returns an invalid answer.
import { responseSchema, systemPrompt, userPrompt } from './prompt.js';
import { parseOpinion, type OpinionErrorCode, type OpinionRequest, type SecondOpinion } from './schema.js';

/** Tried in order. The quickest model goes first, because a person is waiting for the answer. */
export const MODEL_CHAIN = [
  { id: 'gemini-3.5-flash-lite', timeoutMs: 10_000 },
  { id: 'gemini-3.7-flash', timeoutMs: 18_000 },
  { id: 'gemini-3.1-flash-lite', timeoutMs: 10_000 },
] as const;
/** Upper limit for the whole chain; the function's maxDuration in vercel.json is a little longer. */
export const TOTAL_BUDGET_MS = 30_000;
const MIN_ATTEMPT_MS = 3_000;
const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiDeps {
  /** Empty means the function is not configured. */
  apiKey: string;
  fetcher?: typeof fetch;
  now?: () => number;
}

export type OpinionOutcome = { ok: true; opinion: SecondOpinion } | { ok: false; code: OpinionErrorCode };
export type ChainOutcome<T> = { ok: true; value: T } | { ok: false; code: OpinionErrorCode };
type Attempt<T> = { value: T } | 'next' | 'bad_key';

function requestBody(req: OpinionRequest): string {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt(req) }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt(req) }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: responseSchema(req) },
  });
}

interface GeminiAnswer {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

function answerText(json: GeminiAnswer): string {
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  return parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
}

async function isBadKey(res: Response): Promise<boolean> {
  if (res.status === 401 || res.status === 403) return true;
  return res.status === 400 && (await res.text()).includes('API_KEY_INVALID');
}

interface Call<T> {
  model: string;
  timeoutMs: number;
  body: string;
  apiKey: string;
  fetcher: typeof fetch;
  parse: (json: unknown, model: string) => T | null;
}

async function attempt<T>({ model, timeoutMs, body, apiKey, fetcher, parse }: Call<T>): Promise<Attempt<T>> {
  try {
    const res = await fetcher(`${API_ROOT}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      console.warn(`gemini: ${model} returned HTTP ${res.status}`);
      return (await isBadKey(res)) ? 'bad_key' : 'next';
    }
    const value = parse(JSON.parse(answerText((await res.json()) as GeminiAnswer)), model);
    return value === null ? 'next' : { value };
  } catch {
    console.warn(`gemini: ${model} timed out or returned an invalid answer`);
    return 'next';
  }
}

/** Sends one request body down the model chain until an answer passes `parse`. */
export async function runChain<T>(
  body: string,
  parse: (json: unknown, model: string) => T | null,
  deps: GeminiDeps
): Promise<ChainOutcome<T>> {
  const { apiKey, fetcher = fetch, now = Date.now } = deps;
  if (!apiKey) return { ok: false, code: 'not_configured' };
  const deadline = now() + TOTAL_BUDGET_MS;
  for (const { id, timeoutMs } of MODEL_CHAIN) {
    const left = deadline - now();
    if (left < MIN_ATTEMPT_MS) break;
    const result = await attempt({ model: id, timeoutMs: Math.min(timeoutMs, left), body, apiKey, fetcher, parse });
    if (result === 'bad_key') return { ok: false, code: 'not_configured' };
    if (result !== 'next') return { ok: true, value: result.value };
  }
  return { ok: false, code: 'busy' };
}

export async function askGemini(req: OpinionRequest, deps: GeminiDeps): Promise<OpinionOutcome> {
  const outcome = await runChain(requestBody(req), parseOpinion, deps);
  return outcome.ok ? { ok: true, opinion: outcome.value } : outcome;
}
