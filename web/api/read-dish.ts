// POST /api/read-dish: asks Gemini which of our food groups a dish has. Names are never logged or stored here.
import { dishBody, parseDishReading, parseDishRequest } from './_lib/dish.js';
import { runChain } from './_lib/gemini.js';
import { clientIp, createRateLimiter, isSameOrigin, readJson } from './_lib/guard.js';
import { fail, geminiKey, json } from './_lib/http.js';

const MAX_BODY_BYTES = 1_000;
const allow = createRateLimiter();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'bad_request' }, 403);
  if (!allow(clientIp(request))) return fail('rate_limited', { 'retry-after': '60' });
  const input = await readJson(request, MAX_BODY_BYTES, parseDishRequest);
  if (!input) return fail('bad_request');
  const outcome = await runChain(dishBody(input), parseDishReading, { apiKey: geminiKey() });
  return outcome.ok ? json(outcome.value, 200) : fail(outcome.code);
}

export function GET(): Response {
  return json({ error: 'bad_request' }, 405, { allow: 'POST' });
}
