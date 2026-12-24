// Shared JSON responses for the two functions. Answers are never cached.
import type { OpinionErrorCode } from './schema.js';

const STATUS: Record<OpinionErrorCode, number> = { bad_request: 400, rate_limited: 429, not_configured: 503, busy: 503 };

export function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra };
  return new Response(JSON.stringify(body), { status, headers });
}

export function fail(code: OpinionErrorCode, extra?: Record<string, string>): Response {
  return json({ error: code }, STATUS[code], extra);
}

/** trim() also drops a byte-order mark or trailing newline picked up when the variable was stored. */
export function geminiKey(): string {
  return (process.env.GEMINI_API_KEY ?? '').trim();
}
