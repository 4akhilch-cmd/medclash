// POST /api/second-opinion: asks Gemini about a list of medicine and food names. Inputs are never logged or stored.
import { askGemini } from './_lib/gemini.js';
import { clientIp, createRateLimiter, isSameOrigin, readRequest } from './_lib/guard.js';
import type { OpinionErrorCode } from './_lib/schema.js';

const STATUS: Record<OpinionErrorCode, number> = { bad_request: 400, rate_limited: 429, not_configured: 503, busy: 503 };
const allow = createRateLimiter();

function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra };
  return new Response(JSON.stringify(body), { status, headers });
}

function fail(code: OpinionErrorCode, extra?: Record<string, string>): Response {
  return json({ error: code }, STATUS[code], extra);
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'bad_request' }, 403);
  if (!allow(clientIp(request))) return fail('rate_limited', { 'retry-after': '60' });
  const input = await readRequest(request);
  if (!input) return fail('bad_request');
  // trim() also drops a byte-order mark or trailing newline picked up when the variable was stored.
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const outcome = await askGemini(input, { apiKey });
  return outcome.ok ? json(outcome.opinion, 200) : fail(outcome.code);
}

export function GET(): Response {
  return json({ error: 'bad_request' }, 405, { allow: 'POST' });
}
