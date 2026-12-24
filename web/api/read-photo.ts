// POST /api/read-photo: asks Gemini to copy the medicine names from one photo. Photos are never logged or stored here.
import { runChain } from './_lib/gemini.js';
import { clientIp, createRateLimiter, isSameOrigin, readJson } from './_lib/guard.js';
import { fail, geminiKey, json } from './_lib/http.js';
import { MAX_PHOTO_BODY_BYTES, parsePhotoReading, parsePhotoRequest, photoBody } from './_lib/photo.js';

const allow = createRateLimiter();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'bad_request' }, 403);
  if (!allow(clientIp(request))) return fail('rate_limited', { 'retry-after': '60' });
  const input = await readJson(request, MAX_PHOTO_BODY_BYTES, parsePhotoRequest);
  if (!input) return fail('bad_request');
  const outcome = await runChain(photoBody(input), parsePhotoReading, { apiKey: geminiKey() });
  return outcome.ok ? json(outcome.value, 200) : fail(outcome.code);
}

export function GET(): Response {
  return json({ error: 'bad_request' }, 405, { allow: 'POST' });
}
