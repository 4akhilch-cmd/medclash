// POST /api/read-note: asks Gemini to copy the medicines out of a pasted note. Notes are never logged or stored here.
import { runChain } from './_lib/gemini.js';
import { clientIp, createRateLimiter, isSameOrigin, readJson } from './_lib/guard.js';
import { fail, geminiKey, json } from './_lib/http.js';
import { MAX_NOTE_BODY_BYTES, noteBody, parseNoteReading, parseNoteRequest } from './_lib/note.js';

const allow = createRateLimiter();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'bad_request' }, 403);
  if (!allow(clientIp(request))) return fail('rate_limited', { 'retry-after': '60' });
  const input = await readJson(request, MAX_NOTE_BODY_BYTES, parseNoteRequest);
  if (!input) return fail('bad_request');
  const outcome = await runChain(noteBody(input), (answer, model) => parseNoteReading(answer, model, input.text), { apiKey: geminiKey() });
  return outcome.ok ? json(outcome.value, 200) : fail(outcome.code);
}

export function GET(): Response {
  return json({ error: 'bad_request' }, 405, { allow: 'POST' });
}
