import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askGemini, HEDGE_MS, MODEL_CHAIN } from '../api/_lib/gemini';
import { createRateLimiter, isSameOrigin, MAX_BODY_BYTES, readRequest } from '../api/_lib/guard';
import { responseSchema, systemPrompt } from '../api/_lib/prompt';
import { parseOpinion, parseRequest, type OpinionRequest } from '../api/_lib/schema';
import { GET, POST } from '../api/second-opinion';

const URL_ = 'http://localhost/api/second-opinion';
const valid: OpinionRequest = { country: 'in', brands: ['Dolo 650', 'Sinarest'], foods: [], lang: 'en' };
const answer = {
  concerns: [{ type: 'duplicate_ingredient', severity: 'major', items: ['Dolo 650', 'Sinarest'], reason: 'Both contain paracetamol.' }],
  unrecognised: [],
};

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(URL_, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function geminiReply(payload: unknown): Response {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return Response.json({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text }] } }] });
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('request validation', () => {
  it('accepts a valid request and removes duplicates', () => {
    expect(parseRequest({ ...valid, brands: ['A', 'A', 'B'] })?.brands).toEqual(['A', 'B']);
  });

  it.each([
    ['unknown key', { ...valid, age: 72 }],
    ['unknown country', { ...valid, country: 'fr' }],
    ['unknown language', { ...valid, lang: 'fr' }],
    ['too many brands', { ...valid, brands: Array.from({ length: 13 }, (_, i) => `B${i}`) }],
    ['too many foods', { ...valid, foods: Array.from({ length: 9 }, (_, i) => `F${i}`) }],
    ['long name', { ...valid, brands: ['x'.repeat(81), 'B'] }],
    ['blank name', { ...valid, brands: [' ', 'B'] }],
    ['non-string name', { ...valid, brands: [1, 'B'] }],
    ['nothing to compare', { ...valid, brands: ['A'] }],
    ['foods only', { ...valid, brands: [], foods: ['A', 'B'] }],
    ['not an object', [valid]],
  ])('rejects %s', (_name, body) => {
    expect(parseRequest(body)).toBeNull();
  });

  it('rejects oversized, non-JSON and wrongly typed bodies', async () => {
    expect(await readRequest(post(`"${'x'.repeat(MAX_BODY_BYTES)}"`))).toBeNull();
    expect(await readRequest(post('{oops'))).toBeNull();
    expect(await readRequest(post(valid, { 'content-type': 'text/plain' }))).toBeNull();
    expect(await readRequest(post(valid))).toEqual(valid);
  });
});

describe('guards', () => {
  it('requires a matching Origin', () => {
    expect(isSameOrigin(post(valid))).toBe(true);
    expect(isSameOrigin(post(valid, { origin: 'https://evil.example' }))).toBe(false);
    expect(isSameOrigin(post(valid, { origin: 'null' }))).toBe(false);
    expect(isSameOrigin(post(valid, { 'sec-fetch-site': 'cross-site' }))).toBe(false);
    expect(isSameOrigin(new Request(URL_, { method: 'POST' }))).toBe(false);
    expect(isSameOrigin(post(valid, { origin: 'https://app.example', 'x-forwarded-host': 'app.example' }))).toBe(true);
  });

  it('limits each address per minute', () => {
    let t = 0;
    const allow = createRateLimiter(() => t);
    const burst = Array.from({ length: 9 }, () => allow('1.1.1.1'));
    expect(burst.filter(Boolean)).toHaveLength(8);
    expect(allow('2.2.2.2')).toBe(true);
    t = 60_000;
    expect(allow('1.1.1.1')).toBe(true);
  });
});

describe('model answer validation', () => {
  it('drops malformed concerns, cleans text and rejects wrong shapes', () => {
    const long = { ...answer.concerns[0], reason: `a\u0007\u202Eb ${'c'.repeat(400)}` };
    const parsed = parseOpinion({ concerns: [answer.concerns[0], long, { type: 'nope' }], unrecognised: [3, 'X', 'X'] }, 'm');
    expect(parsed?.concerns).toHaveLength(2);
    expect(parsed?.concerns[1]?.reason.startsWith('a b c')).toBe(true);
    expect(parsed?.concerns[1]?.reason.length).toBeLessThanOrEqual(300);
    expect(parsed?.unrecognised).toEqual(['X']);
    expect(parseOpinion({ concerns: [{ bad: 1 }], unrecognised: [] }, 'm')).toBeNull();
    expect(parseOpinion({ concerns: [] }, 'm')).toBeNull();
    expect(parseOpinion('text', 'm')).toBeNull();
  });
});

describe('Gemini chain', () => {
  it('sends the key only in a header and limits items to the submitted names', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => geminiReply(answer));
    const result = await askGemini(valid, { apiKey: 'dummy-key', fetcher });
    expect(result).toEqual({ ok: true, opinion: { model: MODEL_CHAIN[0].id, ...answer } });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(String(url)).not.toContain('dummy-key');
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('dummy-key');
    expect(String(init?.body)).not.toContain('dummy-key');
    expect(JSON.parse(String(init?.body)).generationConfig.temperature).toBe(0);
    expect(responseSchema(valid).properties.unrecognised.items.enum).toEqual(valid.brands);
    expect(systemPrompt({ ...valid, lang: 'te' })).toContain('Telugu');
  });

  it('falls through on overload and invalid output, then reports busy when all fail', async () => {
    const replies = [new Response('', { status: 503 }), geminiReply('not json'), geminiReply(answer)];
    const result = await askGemini(valid, { apiKey: 'k', fetcher: async () => replies.shift()! });
    expect(result.ok && result.opinion.model).toBe(MODEL_CHAIN[2].id);
    const failing = vi.fn(async () => new Response('', { status: 429 }));
    expect(await askGemini(valid, { apiKey: 'k', fetcher: failing })).toEqual({ ok: false, code: 'busy' });
    expect(failing).toHaveBeenCalledTimes(MODEL_CHAIN.length);
  });

  it('does not wait for a slow model: the next one starts, wins, and the slow call is cancelled', async () => {
    vi.useFakeTimers();
    let slowSignal: AbortSignal | null | undefined;
    const fetcher = vi.fn<typeof fetch>((url, init) => {
      if (!String(url).includes(MODEL_CHAIN[0].id)) return Promise.resolve(geminiReply(answer));
      slowSignal = init?.signal;
      return new Promise<Response>(() => undefined);
    });
    const pending = askGemini(valid, { apiKey: 'k', fetcher });
    await vi.advanceTimersByTimeAsync(HEDGE_MS);
    const result = await pending;
    vi.useRealTimers();
    expect(result.ok && result.opinion.model).toBe(MODEL_CHAIN[1].id);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(slowSignal?.aborted).toBe(true);
  });

  it('stops at once on a refused key, and when the time budget is spent', async () => {
    const refused = vi.fn(async () => new Response('{"reason":"API_KEY_INVALID"}', { status: 400 }));
    expect(await askGemini(valid, { apiKey: 'k', fetcher: refused })).toEqual({ ok: false, code: 'not_configured' });
    expect(refused).toHaveBeenCalledTimes(1);
    let t = 0;
    const slow = vi.fn(async () => {
      t += 28_000;
      throw new Error('timeout');
    });
    expect(await askGemini(valid, { apiKey: 'k', fetcher: slow, now: () => t })).toEqual({ ok: false, code: 'busy' });
    expect(slow).toHaveBeenCalledTimes(1);
  });
});

describe('handler', () => {
  const call = async (req: Request) => {
    const res = await POST(req);
    return { status: res.status, body: await res.json() };
  };

  it('trims a stored key with a byte-order mark and newline', async () => {
    vi.stubEnv('GEMINI_API_KEY', '\uFEFFdummy-key\r\n');
    const fetcher = vi.fn<typeof fetch>(async () => geminiReply(answer));
    vi.stubGlobal('fetch', fetcher);
    expect((await call(post(valid, { 'x-real-ip': 'a' }))).status).toBe(200);
    expect(new Headers(fetcher.mock.calls[0]![1]?.headers).get('x-goog-api-key')).toBe('dummy-key');
  });

  it.each(['', ' \r\n', '\uFEFF\n'])('reports not_configured for an empty key %j without calling out', async (key) => {
    vi.stubEnv('GEMINI_API_KEY', key);
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(await call(post(valid, { 'x-real-ip': 'b' }))).toEqual({ status: 503, body: { error: 'not_configured' } });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('refuses foreign origins, bad bodies, GET and bursts', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    expect((await call(post(valid, { origin: 'https://evil.example' }))).status).toBe(403);
    expect(await call(post({}, { 'x-real-ip': 'c' }))).toEqual({ status: 400, body: { error: 'bad_request' } });
    expect(GET().status).toBe(405);
    for (let i = 0; i < 8; i++) await POST(post(valid, { 'x-real-ip': 'd' }));
    expect(await call(post(valid, { 'x-real-ip': 'd' }))).toEqual({ status: 429, body: { error: 'rate_limited' } });
  });
});
