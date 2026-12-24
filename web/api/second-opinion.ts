// POST /api/second-opinion: asks Gemini about a list of medicine and food names. Inputs are never logged or stored.
import { askGemini } from './_lib/gemini.js';
import { clientIp, createRateLimiter, isSameOrigin, readRequest } from './_lib/guard.js';
import { fail, geminiKey, json } from './_lib/http.js';

const allow = createRateLimiter();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'bad_request' }, 403);
  if (!allow(clientIp(request))) return fail('rate_limited', { 'retry-after': '60' });
  const input = await readRequest(request);
  if (!input) return fail('bad_request');
  const outcome = await askGemini(input, { apiKey: geminiKey() });
  return outcome.ok ? json(outcome.opinion, 200) : fail(outcome.code);
}

export function GET(): Response {
  return json({ error: 'bad_request' }, 405, { allow: 'POST' });
}
