// Request guards: same-origin check, bounded JSON body, and a best-effort per-IP rate limit.
import { parseRequest, type OpinionRequest } from './schema.js';

export const MAX_BODY_BYTES = 8_192;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;
const MAX_TRACKED_IPS = 2_000;

/** Browsers always send Origin on a POST, so a missing or foreign one is refused. */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;
  try {
    return origin !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readBounded(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes || !request.body) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    bytes += chunk.byteLength;
    if (bytes > maxBytes) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

/** Reads a JSON body of limited size and checks it with `parse`; anything unexpected gives null. */
export async function readJson<T>(
  request: Request,
  maxBytes: number,
  parse: (json: unknown) => T | null
): Promise<T | null> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return null;
  try {
    const text = await readBounded(request, maxBytes);
    return text === null ? null : parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export function readRequest(request: Request): Promise<OpinionRequest | null> {
  return readJson(request, MAX_BODY_BYTES, parseRequest);
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return request.headers.get('x-real-ip') ?? (forwarded || 'unknown');
}

/** Fixed one-minute window held in memory: it covers one warm instance only, so it slows abuse rather than stopping it. */
export function createRateLimiter(now: () => number = Date.now): (ip: string) => boolean {
  const windows = new Map<string, { start: number; count: number }>();
  return (ip) => {
    const t = now();
    const current = windows.get(ip);
    if (current && t - current.start < WINDOW_MS) {
      current.count += 1;
      return current.count <= MAX_PER_WINDOW;
    }
    if (windows.size >= MAX_TRACKED_IPS) windows.clear();
    windows.set(ip, { start: t, count: 1 });
    return true;
  };
}
