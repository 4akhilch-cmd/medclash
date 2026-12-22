import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseOpinion, type OpinionRequest } from '../api/_lib/schema';
import { SECOND_OPINION_STRINGS } from '../src/i18n/secondOpinion';
import { findRecording, getSecondOpinion, OPINION_URL } from '../src/secondOpinionClient';

const file = path.resolve(__dirname, '..', 'public', 'second-opinions.json');
const recorded = JSON.parse(fs.readFileSync(file, 'utf-8')) as {
  recordings: (Pick<OpinionRequest, 'country' | 'brands' | 'foods'> & { id: string; opinion: { model: string } })[];
};
const known: OpinionRequest = { country: 'in', brands: ['sinarest', 'Dolo 650'], foods: [], lang: 'hi' };
const unknown: OpinionRequest = { ...known, brands: ['Dolo 650', 'Telma 40'] };
const opinion = { model: 'gemini-test', concerns: [], unrecognised: [] };

function fetcherWith(live: () => Response | Promise<Response>) {
  return vi.fn(async (url: string | URL | Request) => (url === OPINION_URL ? live() : Response.json(recorded)));
}
const run = (req: OpinionRequest, fetcher: typeof fetch, signal = new AbortController().signal) =>
  getSecondOpinion(req, { signal, fetcher });

describe('getSecondOpinion', () => {
  it('returns the live answer without loading recordings', async () => {
    const fetcher = fetcherWith(() => Response.json(opinion));
    expect(await run(known, fetcher)).toEqual({ kind: 'live', opinion, lang: 'hi' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['not_configured', () => Response.json({ error: 'not_configured' }, { status: 503 })],
    ['busy', () => Response.json({ error: 'busy' }, { status: 503 })],
    ['rate_limited', () => Response.json({ error: 'rate_limited' }, { status: 429 })],
    ['busy', () => new Response('<!doctype html>')],
    ['busy', () => new Response('', { status: 504 })],
    ['busy', () => Response.json({ model: 'm', concerns: 'x' })],
    ['busy', () => Promise.reject(new TypeError('offline'))],
  ])('on %s uses the recording when there is one, else the typed error', async (code, live) => {
    expect(await run(known, fetcherWith(live))).toMatchObject({ kind: 'recorded', lang: 'en' });
    expect(await run(unknown, fetcherWith(live))).toEqual({ kind: 'unavailable', code });
  });

  it('survives missing recordings and stops after an abort', async () => {
    const down = vi.fn(async () => new Response('nope', { status: 404 }));
    expect(await run(known, down)).toEqual({ kind: 'unavailable', code: 'busy' });
    const aborted = vi.fn(async () => Promise.reject(new DOMException('gone', 'AbortError')));
    await run(known, aborted, AbortSignal.abort());
    expect(aborted).toHaveBeenCalledTimes(1);
  });
});

describe('recorded answers', () => {
  it('are all valid and found by their own cabinet, in that country only', () => {
    expect(recorded.recordings).toHaveLength(7);
    for (const r of recorded.recordings) {
      expect(parseOpinion(r.opinion, r.opinion.model)?.concerns).toEqual((r.opinion as unknown as typeof opinion).concerns);
      expect(findRecording(recorded, r)?.kind).toBe('recorded');
      expect(findRecording(recorded, { ...r, country: r.country === 'in' ? 'us' : 'in' })).toBeNull();
    }
    expect(findRecording({ recordings: [null, { brands: [] }] }, known)).toBeNull();
    expect(findRecording(null, known)).toBeNull();
  });
});

describe('strings', () => {
  it('are filled in for every language', () => {
    const keys = Object.keys(SECOND_OPINION_STRINGS.en).sort();
    for (const s of Object.values(SECOND_OPINION_STRINGS)) {
      expect(Object.keys(s).sort()).toEqual(keys);
      expect(s.recorded('gemini-x', '2026-12-22')).toMatch(/gemini-x.*2026-12-22/);
    }
  });
});
